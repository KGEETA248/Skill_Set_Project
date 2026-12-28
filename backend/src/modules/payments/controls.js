import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { transaction, audit, fail } from "../../common/auth.js";
import { lockActor, limit } from "../../middleware/access.js";
import { check, gateway } from "./gateway.js";

export const controls = Router();
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{1,32}$/);
function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success)
    fail(400, "COUPON", "Check course, code, dates, discount and usage limit.");
  return result.data;
}
const page = z.coerce.number().int().min(1).max(100000).default(1);
controls.get("/reviews/:id", async (req, res) => {
  const id = parse(z.uuid(), req.params.id);
  const { rows } = await pool.query(
    `SELECT l.*,u.full_name reviewer FROM reconciliation_log l LEFT JOIN users u ON u.id=l.actor WHERE order_id=$1 ORDER BY recorded_at DESC,l.id LIMIT 20 OFFSET $2`,
    [id, (parse(page, req.query.page) - 1) * 20],
  );
  res.json({ data: rows });
});
controls.get("/coupons", async (req, res) => {
  const v = parse(
    z.strictObject({
      search: z.string().max(120).default(""),
      active: z.enum(["all", "true", "false"]).default("all"),
      page,
    }),
    req.query,
  );
  const { rows } = await pool.query(
    `SELECT k.*,c.title,
 (SELECT count(*) FROM checkout_orders o JOIN payments p ON p.order_id=o.id WHERE o.course_id=c.id AND o.coupon=k.code) redeemed,
 (SELECT count(*) FROM checkout_orders o WHERE o.course_id=c.id AND o.coupon=k.code AND o.released_at IS NULL AND NOT EXISTS(SELECT FROM payments p WHERE p.order_id=o.id)) held
 FROM course_coupons k JOIN courses c ON c.id=k.course_id WHERE strpos(lower(c.title||' '||k.code),lower($1))>0 AND ($2='all' OR k.active::text=$2)
 ORDER BY k.expires_at DESC,k.course_id,k.code LIMIT 20 OFFSET $3`,
    [v.search, v.active, (v.page - 1) * 20],
  );
  const courses = (
    await pool.query(
      `SELECT c.id,c.title,f.currency,f.fee-f.discount net FROM courses c JOIN LATERAL(SELECT * FROM fee_configurations WHERE course_id=c.id ORDER BY version DESC LIMIT 1) f ON true WHERE f.currency='INR' ORDER BY c.title,c.id`,
    )
  ).rows;
  res.json({ data: { rows, courses } });
});
controls.get("/redemptions", async (req, res) => {
  const v = parse(z.strictObject({ course: z.uuid(), code, page }), req.query);
  const { rows } = await pool.query(
    `SELECT p.confirmed_at,p.payment_id,p.refunded,o.saving,o.amount FROM checkout_orders o JOIN payments p ON p.order_id=o.id WHERE o.course_id=$1 AND o.coupon=$2 ORDER BY p.confirmed_at DESC,o.id LIMIT 20 OFFSET $3`,
    [v.course, v.code, (v.page - 1) * 20],
  );
  res.json({ data: rows });
});
controls.post("/coupons", limit(60), async (req, res) => {
  gateway();
  const v = parse(
    z.strictObject({
      course: z.uuid(),
      code,
      paise: z.number().int().positive(),
      start: z.iso.datetime().nullable(),
      end: z.iso.datetime(),
      active: z.boolean(),
      limit: z.number().int().positive().max(2147483647).nullable(),
      edit: z.boolean(),
    }),
    req.body,
  );
  check(
    !v.start || Date.parse(v.start) < Date.parse(v.end),
    "Start must precede expiry.",
  );
  await transaction(async (db) => {
    await lockActor(db, req);
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const args = [v.course, v.code, v.paise, v.start, v.end, v.limit, v.active];
    if (v.active || !v.edit) {
      const fee = (
        await db.query(
          "SELECT currency,fee-discount net FROM fee_configurations WHERE course_id=$1 ORDER BY version DESC LIMIT 1",
          [v.course],
        )
      ).rows[0];
      check(
        fee?.currency === "INR" && Number(fee.net) - v.paise >= 100,
        "Choose INR and leave at least ₹1 payable.",
      );
      check(Date.parse(v.end) > Date.now(), "Choose a future expiry.");
    }
    if (v.limit) {
      const used = await db.query(
        "SELECT count(*) n FROM checkout_orders o WHERE course_id=$1 AND coupon=$2 AND (released_at IS NULL OR EXISTS(SELECT FROM payments WHERE order_id=o.id))",
        args.slice(0, 2),
      );
      check(
        Number(used.rows[0].n) <= v.limit,
        "Limit cannot be below committed uses and reservations.",
      );
    }
    const result = await db.query(
      v.edit
        ? "UPDATE course_coupons SET paise=$3,starts_at=$4,expires_at=$5,usage_limit=$6,active=$7 WHERE course_id=$1 AND code=$2"
        : "INSERT INTO course_coupons(course_id,code,paise,starts_at,expires_at,usage_limit,active) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
      args,
    );
    check(result.rowCount, "Coupon already exists or is unavailable.");
    await audit(
      db,
      "coupon." + (v.edit ? "updated." : "created.") + v.course + "." + v.code,
      req.user.id,
      req.user.id,
    );
  });
  res.json({ data: { saved: true } });
});
