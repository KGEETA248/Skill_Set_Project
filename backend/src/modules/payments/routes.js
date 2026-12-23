import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { transaction, fail, audit } from "../../common/auth.js";
import { role, lockActor, limit } from "../../middleware/access.js";
import {
  gateway,
  remote,
  check,
  signed,
  bind,
  recover,
  settle,
} from "./gateway.js";

export const payments = Router();
const student = role("STUDENT"),
  throttle = limit(50);
function input(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    fail(400, "INVALID_PAYMENT", "Check course, coupon or payment reference.");
  return parsed.data;
}
const one = async (db, sql, args) => (await db.query(sql, args)).rows[0];
const quote = {
  slug: z.string().min(1).max(250),
  coupon: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{0,32}$/)
    .default(""),
};
async function reserve(req, create) {
  gateway();
  const { slug, coupon, expected } = input(
    z.strictObject(
      create ? { ...quote, expected: z.number().int().positive() } : quote,
    ),
    req.body,
  );
  return transaction(async (db) => {
    await lockActor(db, req);
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const c = await one(
      db,
      `SELECT c.id,c.title,c.access_days,f.fee,f.discount,f.currency
 FROM courses c JOIN course_categories k ON k.id=c.category_id
 JOIN LATERAL(SELECT * FROM fee_configurations WHERE course_id=c.id ORDER BY version DESC LIMIT 1) f ON true
 WHERE c.slug=$1 AND c.status='PUBLISHED' AND k.status='ACTIVE'`,
      [slug],
    );
    check(
      c && req.user.student_id,
      "Published course and student profile required.",
    );
    const prior = await one(
      db,
      "SELECT o.*,p.payment_id FROM checkout_orders o LEFT JOIN payments p ON p.order_id=o.id WHERE user_id=$1 AND course_id=$2",
      [req.user.id, c.id],
    );
    check(!prior?.payment_id, "Already purchased. See My Courses.");
    check(c.currency === "INR", "Test checkout requires INR.");
    const offer =
      coupon &&
      (await one(
        db,
        "SELECT paise FROM course_coupons WHERE course_id=$1 AND code=$2 AND active AND expires_at>now() FOR SHARE",
        [c.id, coupon],
      ));
    check(!coupon || offer, "This coupon is invalid or expired.");
    const saving = Number(offer?.paise || 0),
      amount = Number(c.fee) - Number(c.discount) - saving;
    check(
      Number.isSafeInteger(amount) && amount >= 100,
      "Minimum payable amount is INR 1.",
    );
    check(
      !create || amount === expected,
      "Price changed. Review your total again.",
    );
    const batch = await one(
      db,
      `SELECT b.id,b.name FROM batches b WHERE course_id=$1 AND status IN ('ACTIVE','UPCOMING') AND ends>=current_date
 AND (b.id=$2 OR ($2 IS NULL AND capacity>(SELECT count(*) FROM checkout_orders WHERE batch_id=b.id)))
 ORDER BY starts,id LIMIT 1 FOR UPDATE`,
      [c.id, prior?.batch_id ?? null],
    );
    check(batch, "No eligible seats available.");
    if (prior)
      check(
        prior.coupon === coupon &&
          Number(prior.amount) === amount &&
          Number(prior.fee) === Number(c.fee) &&
          Number(prior.discount) === Number(c.discount) &&
          prior.access_days === c.access_days,
        "Existing reservation differs. Check Payment History or contact support.",
      );
    if (!create)
      return {
        title: c.title,
        fee: Number(c.fee),
        discount: Number(c.discount),
        coupon,
        saving,
        amount,
        currency: c.currency,
        batch: batch.name,
      };
    if (prior) return prior;
    const order = await one(
      db,
      `INSERT INTO checkout_orders(user_id,course_id,batch_id,title,access_days,currency,fee,discount,coupon,saving,amount)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        req.user.id,
        c.id,
        batch.id,
        c.title,
        c.access_days,
        c.currency,
        c.fee,
        c.discount,
        coupon,
        saving,
        amount,
      ],
    );
    return { ...order, fresh: true };
  });
}
async function reconcile(o) {
  await recover(o);
  const { items } = await remote((s) => s.orders.fetchPayments(o.provider_id));
  const paid = items.find(
    (p) => p.captured || ["captured", "refunded"].includes(p.status),
  );
  if (paid) {
    await settle(o, paid.id);
    return true;
  }
  check(
    items.every((p) => p.status === "failed"),
    "Payment pending. Check again later.",
  );
  return false;
}
payments.post("/student/checkout/quote", student, async (req, res) =>
  res.json({ data: await reserve(req, false) }),
);
payments.post("/student/checkout", student, throttle, async (req, res) => {
  const o = await reserve(req, true);
  if (o.fresh) {
    const r = await remote((s) =>
      s.orders.create({
        receipt: o.id,
        amount: Number(o.amount),
        currency: o.currency,
        partial_payment: false,
      }),
    );
    await bind(o, r);
  } else if (await reconcile(o)) return res.json({ data: { paid: true } });
  res.json({
    data: {
      key: env.RAZORPAY_KEY_ID,
      order_id: o.provider_id,
      amount: Number(o.amount),
      currency: o.currency,
    },
  });
});
const pid = z.string().regex(/^pay_[a-zA-Z0-9]{1,64}$/);
payments.post(
  "/student/payments/verify",
  student,
  throttle,
  async (req, res) => {
    const v = input(
      z.strictObject({
        razorpay_order_id: z.string().regex(/^order_[a-zA-Z0-9]{1,64}$/),
        razorpay_payment_id: pid,
        razorpay_signature: z.string().length(64),
      }),
      req.body,
    );
    gateway();
    const o = await one(
      pool,
      "SELECT * FROM checkout_orders WHERE user_id=$1 AND provider_id=$2",
      [req.user.id, v.razorpay_order_id],
    );
    if (!o) fail(404, "ORDER", "Order unavailable.");
    signed(
      o.provider_id + "|" + v.razorpay_payment_id,
      v.razorpay_signature,
      env.RAZORPAY_KEY_SECRET,
    );
    await settle(o, v.razorpay_payment_id);
    res.json({ data: { paid: true } });
  },
);
payments.post(
  "/student/payments/reconcile",
  student,
  throttle,
  async (req, res) => {
    const o = await one(
      pool,
      "SELECT * FROM checkout_orders WHERE user_id=$1 AND id=$2",
      [req.user.id, input(z.uuid(), req.body?.id)],
    );
    if (!o) fail(404, "ORDER", "Order unavailable.");
    res.json({ data: { paid: await reconcile(o) } });
  },
);

export async function webhook(req, res) {
  gateway();
  if (!Buffer.isBuffer(req.body)) fail(400, "BODY", "Expected JSON.");
  signed(
    req.body,
    req.get("X-Razorpay-Signature"),
    env.RAZORPAY_WEBHOOK_SECRET,
  );
  let body;
  try {
    body = JSON.parse(req.body);
  } catch {
    fail(400, "BODY", "Invalid JSON.");
  }
  const kind = body?.event;
  if (
    ![
      "payment.captured",
      "order.paid",
      "refund.created",
      "refund.processed",
      "refund.failed",
      "payment.refunded",
    ].includes(kind)
  )
    return res.sendStatus(204);
  const id = input(z.string().min(1).max(200), req.get("x-razorpay-event-id"));
  if (await one(pool, "SELECT 1 FROM payment_events WHERE event_id=$1", [id]))
    return res.sendStatus(204);
  const refund = body.payload?.refund?.entity;
  const payment = input(
    pid,
    refund?.payment_id ?? body.payload?.payment?.entity?.id,
  );
  const p = await remote((s) => s.payments.fetch(payment));
  const r = await remote((s) => s.orders.fetch(p.order_id));
  if (!z.uuid().safeParse(r.receipt).success) return res.sendStatus(204);
  const o = await one(pool, "SELECT * FROM checkout_orders WHERE id=$1", [
    r.receipt,
  ]);
  if (!o) return res.sendStatus(204);
  await bind(o, r);
  await settle(o, payment, {
    id,
    kind,
    refund: refund?.id,
    amount: refund?.amount,
  });
  res.sendStatus(204);
}

payments.post("/admin/student-batches", role("ADMIN"), async (req, res) => {
  const parsed = z
    .strictObject({
      order: z.uuid(),
      batch: z.uuid(),
      revision: z.number().int().nonnegative(),
    })
    .safeParse(req.body);
  if (!parsed.success)
    fail(400, "INVALID_ALLOCATION", "Choose a student and batch.");
  const { order, batch, revision } = parsed.data;
  const conflict = (message) => fail(409, "BATCH_CONFLICT", message);
  await transaction(async (db) => {
    await lockActor(db, req);
    // Same lock as checkout and Admin batch edits. Count seats after acquiring it.
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const seat = await one(
      db,
      `SELECT o.user_id,o.batch_id,o.course_id FROM checkout_orders o
 JOIN payments p ON p.order_id=o.id JOIN enrollments e ON e.order_id=o.id JOIN users u ON u.id=o.user_id
 WHERE o.id=$1 AND e.valid_until>now() AND p.refunded=0 AND u.status='ACTIVE'
 AND u.role='STUDENT' AND u.verified_at IS NOT NULL FOR UPDATE OF o,p,e,u`,
      [order],
    );
    if (!seat)
      conflict(
        "A verified active student with a paid, current enrollment is required.",
      );
    const current = await one(
      db,
      "SELECT coalesce(max(revision),0) revision FROM student_batch_changes WHERE order_id=$1",
      [order],
    );
    if (current.revision !== revision)
      conflict("Assignment changed. Refresh before continuing.");
    const target = await one(
      db,
      `SELECT id,capacity FROM batches WHERE id=$1 AND course_id=$2
 AND status IN ('UPCOMING','ACTIVE') AND ends>=current_date FOR UPDATE`,
      [batch, seat.course_id],
    );
    if (!target)
      conflict("Select an open batch for this course that has not ended.");
    if (revision && seat.batch_id === target.id)
      conflict("Already assigned to this batch.");
    const used = await one(
      db,
      "SELECT count(*)::int total FROM checkout_orders WHERE batch_id=$1 AND id<>$2",
      [batch, order],
    );
    if (used.total >= target.capacity)
      conflict("No seat available in this batch.");
    await db.query("UPDATE checkout_orders SET batch_id=$1 WHERE id=$2", [
      batch,
      order,
    ]);
    await db.query(
      "INSERT INTO student_batch_changes(order_id,revision,previous_seat,batch_id,actor_id) VALUES($1,$2,$3,$4,$5)",
      [order, revision + 1, seat.batch_id, batch, req.user.id],
    );
    await audit(
      db,
      revision ? "student.batch.reassigned" : "student.batch.allocated",
      seat.user_id,
      req.user.id,
    );
  });
  res.json({
    data: { message: revision ? "Student reassigned." : "Student allocated." },
  });
});

function history(admin) {
  return async (req, res) => {
    const result = await pool.query(
      `SELECT o.id,o.title,o.amount,o.currency,o.coupon,o.provider_id,o.created_at,
 CASE WHEN b.id IS NOT NULL THEN json_build_object('name',b.name,'starts',b.starts,'ends',b.ends,'status',b.status) END AS batch,
 p.payment_id,p.confirmed_at,p.refunded,e.valid_until,s.student_id,u.full_name,
 CASE WHEN p.refunded=o.amount THEN 'Refunded · review' WHEN p.refunded>0 THEN 'Partial refund · review'
 WHEN p.payment_id IS NULL THEN 'Unconfirmed' ELSE 'Captured' END AS status,
 CASE WHEN e.valid_until>now() THEN 'Active' WHEN e.valid_until IS NULL THEN 'Pending' ELSE 'Expired' END AS enrollment,
 (SELECT json_agg(d.kind) FROM payment_documents d WHERE d.order_id=o.id) AS documents
 FROM checkout_orders o JOIN users u ON u.id=o.user_id JOIN student_profiles s ON s.user_id=u.id
 LEFT JOIN payments p ON p.order_id=o.id LEFT JOIN enrollments e ON e.order_id=o.id
 LEFT JOIN batches b ON b.id=o.batch_id AND EXISTS(SELECT 1 FROM student_batch_changes ch WHERE ch.order_id=o.id)
 WHERE ($1::uuid IS NULL OR o.user_id=$1) ORDER BY o.created_at DESC`,
      [admin ? null : req.user.id],
    );
    res.json({ data: result.rows });
  };
}
payments.get("/admin/payments", role("ADMIN"), history(true));
payments.get("/student/payments", student, history(false));
payments.get("/student/payments/:id/:kind", student, async (req, res) => {
  const d = await one(
    pool,
    `SELECT d.id,d.kind,o.title,o.amount,o.fee,o.discount,o.saving,p.payment_id,p.confirmed_at,s.student_id
 FROM checkout_orders o JOIN payment_documents d ON d.order_id=o.id JOIN payments p ON p.order_id=o.id JOIN student_profiles s ON s.user_id=o.user_id
 WHERE o.id=$1 AND o.user_id=$2 AND d.kind=$3`,
    [input(z.uuid(), req.params.id), req.user.id, req.params.kind],
  );
  if (!d) fail(404, "DOCUMENT", "Document unavailable.");
  const money = (n) => "INR " + (Number(n) / 100).toFixed(2);
  res
    .attachment(d.kind + "-" + d.id + ".txt")
    .type("text/plain")
    .send(
      [
        "Skill Set · Test Mode · " + d.kind + " " + d.id,
        "No real payment or tax value",
        d.confirmed_at.toISOString(),
        "Student " + d.student_id,
        d.title,
        "Fee " + money(d.fee),
        "Discount " + money(d.discount),
        "Coupon " + money(d.saving),
        "Paid " + money(d.amount),
        d.payment_id,
      ].join("\n"),
    );
});
