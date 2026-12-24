import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { audit } from "../../common/auth.js";
import { role, limit } from "../../middleware/access.js";
import {
  one,
  rows,
  check,
  parse,
  uuid,
  write,
} from "../communication/policy.js";
import {
  activities,
  roster,
  recalc,
  reserve,
  notify,
  event,
} from "./engine.js";
import { render } from "./pdf.js";
export const awards = Router();
const dev = () => check(env.NODE_ENV === "development");
export async function verify(req, res) {
  dev();
  const code = parse(z.string().trim().min(1).max(60), req.query.code);
  const item = await one(
    pool,
    `UPDATE certificates SET views=views+1,checked_at=now() WHERE status IN ('VALID','REPLACED','REVOKED') AND (number=upper($1) OR token::text=lower($1)) RETURNING status,number,issued,details->>'course' course`,
    [code],
  );
  res.json({
    data: {
      ...(item || { status: "NOT FOUND" }),
      issuer: "Skill Set",
      label: "DEVELOPMENT — TEST CERTIFICATE",
    },
  });
}
awards.use((req, res, next) => {
  dev();
  next();
});
awards.get("/", async (req, res) => {
  const admin = req.user.role === "ADMIN";
  res.json({
    data: {
      records: await roster(pool, req.user),
      templates: admin
        ? await rows(
            pool,
            "SELECT * FROM award_templates ORDER BY version DESC",
          )
        : [],
      assignments:
        req.user.role === "FACULTY"
          ? await rows(
              pool,
              `SELECT c.title,s.name subject,b.name batch FROM faculty_assignments f JOIN courses c ON c.id=f.course_id LEFT JOIN subjects s ON s.id=f.subject_id LEFT JOIN batches b ON b.id=f.batch_id WHERE f.faculty_id=$1 AND f.ended_at IS NULL`,
              [req.user.id],
            )
          : [],
    },
  });
});
awards.get("/file/:id", async (req, res) => {
  const c = check(
    await one(
      pool,
      `SELECT number,pdf FROM certificates z JOIN checkout_orders o ON o.id=z.enrollment WHERE z.id=$1 AND z.pdf IS NOT NULL AND ($2='ADMIN' OR o.user_id=$3 AND z.status='VALID')`,
      [parse(uuid, req.params.id), req.user.role, req.user.id],
    ),
  );
  res
    .set({
      "Content-Disposition":
        (req.query.download ? "attachment" : "inline") +
        '; filename="' +
        c.number +
        '.pdf"',
      "Content-Type": "application/pdf",
    })
    .send(c.pdf);
});
awards.use(role("ADMIN"));
const history =
  "SELECT * FROM completion_criteria WHERE course_id=$1 ORDER BY version DESC";
awards.get("/criteria/:id", async (req, res) => {
  const id = parse(uuid, req.params.id);
  res.json({
    data: {
      history: await rows(pool, history, [id]),
      activities: await rows(pool, activities, [id]),
    },
  });
});
const text = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}]+$/u);
const reason = text.min(5);
awards.get("/preview", async (req, res) => {
  const t = await one(
    pool,
    "SELECT settings FROM award_templates ORDER BY version DESC LIMIT 1",
  );
  res
    .type("application/pdf")
    .send(
      await render({
        ...t,
        details: {
          name: "Template preview",
          course: "Sample course · No award",
          earned: new Date(),
        },
        number: "PREVIEW",
        issued: new Date(),
        token: "preview",
      }),
    );
});
awards.post(
  "/",
  limit(50),
  write(async (db, user, req) => {
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const { action } = parse(
      z.object({
        action: z.enum([
          "criteria",
          "recalculate",
          "template",
          "retry",
          "correct",
          "revoke",
        ]),
      }),
      req.body,
    );
    const v = req.body;
    if (action === "template") {
      const settings = parse(
        z.object({
          heading: text,
          wording: text,
          color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
          logo: z.boolean(),
          signer: z.union([text, z.literal("")]),
          designation: z.union([text, z.literal("")]),
        }),
        v,
      );
      check(
        !!settings.signer === !!settings.designation,
        "Provide both signatory fields or leave both empty.",
        400,
      );
      await db.query(
        "INSERT INTO award_templates(settings,actor) VALUES($1,$2)",
        [settings, user.id],
      );
    } else {
      const id = parse(uuid, v.id);
      if (action === "criteria") {
        const r = check(await one(db, history, [id]));
        const pct = z.number().int().min(0).max(100);
        const rule = parse(
          z.object({ progress: pct, mandatory: z.array(uuid).max(500) }),
          v,
        );
        const items = await rows(db, activities, [id]);
        const valid = rule.mandatory.every((key) =>
          items.some((i) => i.id === key && !i.batch_id),
        );
        check(
          r.version === v.version &&
            valid &&
            new Set(rule.mandatory).size === rule.mandatory.length,
          "Refresh criteria and select only available course-wide work.",
          409,
        );
        check(
          r.lessons +
            r.assignments +
            r.exams +
            rule.progress +
            rule.mandatory.length >
            0,
          "Empty criteria cannot issue certificates.",
          400,
        );
        await db.query(
          "INSERT INTO completion_criteria(course_id,version,lessons,assignments,exams,passing,requirements) VALUES($1,$2,$3,$4,$5,$6,$7)",
          [
            id,
            r.version + 1,
            r.lessons,
            r.assignments,
            r.exams,
            r.passing,
            rule,
          ],
        );
      } else if (action === "recalculate") {
        const r = await recalc(db, id);
        await audit(db, "completion.review." + id, r.user_id, user.id);
        return {
          message: r.eligible
            ? "Eligible. New awards generate automatically."
            : "Review outstanding requirements.",
        };
      } else {
        const c = check(
          await one(
            db,
            "SELECT id,enrollment,status,details FROM certificates WHERE id=$1 FOR UPDATE",
            [id],
          ),
        );
        if (action === "retry") {
          check(
            c.status === "FAILED" &&
              !(await one(
                db,
                "SELECT 1 FROM certificates child JOIN certificates original ON child.previous=original.id WHERE child.id=$1 AND original.status<>'VALID'",
                [id],
              )),
            "Original no longer valid.",
            409,
          );
          await db.query(
            "UPDATE certificates SET status='PENDING' WHERE id=$1",
            [id],
          );
          await event(db, id, user.id, "Retry");
        } else {
          const why = parse(reason, v.reason);
          check(
            c.status === "VALID" && v.confirm === true,
            "Confirm a valid certificate.",
            409,
          );
          const pending = await one(
            db,
            "SELECT status FROM certificates WHERE previous=$1",
            [id],
          );
          if (action === "correct") {
            check(!pending, "A replacement already exists.", 409);
            const name = parse(text, v.name);
            check(
              name !== c.details.name,
              "Provide an approved corrected name.",
              400,
            );
            await reserve(
              db,
              c.enrollment,
              name,
              c.details.course,
              c.details.earned,
              id,
              user.id,
              why,
            );
            await event(db, id, user.id, "Correction authorized", why);
          } else {
            await db.query(
              "UPDATE certificates SET status='REVOKED' WHERE id=$1",
              [id],
            );
            await db.query(
              "UPDATE certificates SET status='FAILED' WHERE previous=$1 AND status='PENDING'",
              [id],
            );
            await event(db, id, user.id, "Revoked", why);
            await notify(db, "Certificate revoked", c.enrollment);
          }
        }
      }
    }
    await audit(db, "certificate." + action, user.id, user.id);
    return { message: "Saved. Refresh to check processing." };
  }),
);
