import { randomInt } from "node:crypto";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { transaction, fail } from "../../common/auth.js";
import { row } from "../assignments/policy.js";
export function must(ok, msg = "Assessment unavailable", status = 409) {
  if (!ok) fail(status, "ASSESSMENT", msg);
  return ok;
}
export function parse(schema, value) {
  const r = schema.safeParse(value);
  must(
    r.success,
    "Check " + (r.error?.issues[0].path.join(".") || "the assessment fields"),
    400,
  );
  return r.data;
}
export const uuid = (x) => parse(z.uuid(), x);
export const text = (n) => z.string().trim().min(1).max(n);
export const score = z.number().int().min(0).max(1000000);
export const target = {
  course_id: z.uuid(),
  subject_id: z.uuid(),
  batch_id: z.uuid().nullable(),
  module_id: z.uuid().nullable(),
  topic_id: z.uuid().nullable(),
};
export const question = z
  .strictObject({
    type: z.enum(["Single", "Multiple", "Boolean", "Short", "Descriptive"]),
    difficulty: z.enum(["Easy", "Medium", "Hard"]),
    prompt: text(4000),
    options: z.array(text(500)).max(20),
    key: z.array(text(500)).max(20),
    model: z.string().max(5000),
    explanation: z.string().max(5000),
    marks: score.positive(),
  })
  .refine((q) => {
    const o = q.options,
      k = q.key;
    if (!["Single", "Multiple", "Boolean"].includes(q.type))
      return !o.length && !k.length;
    return (
      o.length >= 2 &&
      new Set(o).size === o.length &&
      new Set(k).size === k.length &&
      k.every((a) => o.includes(a)) &&
      k.length > 0 &&
      (q.type === "Multiple" || k.length === 1) &&
      (q.type !== "Boolean" || JSON.stringify(o) === '["True","False"]')
    );
  });
export const config = z.strictObject({
  kind: z.enum(["Quiz", "Exam"]),
  title: text(180),
  description: text(3000),
  instructions: text(5000),
  minutes: z.number().int().positive().max(1000000),
  limit: z.number().int().positive().max(1000000),
  pass: z.number().int().nonnegative().nullable(),
  shuffle: z.boolean(),
  mix: z.boolean(),
  keys: z.boolean(),
  extra: z.boolean(),
  total: z.number().int().positive(),
});
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const event = (
  db,
  actor,
  action,
  exam = null,
  attempt = null,
  details = {},
  question = null,
) =>
  db.query(
    "INSERT INTO exam_events(actor,action,exam,attempt,details,question) VALUES($1,$2,$3,$4,$5,$6)",
    [actor, action, exam, attempt, JSON.stringify(details), question],
  );
export const now = async (db) =>
  (await row(db, "SELECT clock_timestamp() ts", [])).ts;
export function answers(paper, input) {
  const values = parse(
    z.record(
      z.string(),
      z.strictObject({
        value: z.union([z.string().max(12000), z.array(text(500)).max(20)]),
        review: z.boolean(),
      }),
    ),
    input,
  );
  for (const [i, { value }] of Object.entries(values)) {
    const q = paper.find((q) => q.id === i);
    must(
      q &&
        (q.options.length
          ? Array.isArray(value) &&
            new Set(value).size === value.length &&
            value.every((x) => q.options.includes(x)) &&
            (q.type === "Multiple" || value.length <= 1)
          : typeof value === "string"),
      "Invalid answer",
      400,
    );
  }
  return values;
}
export function grade(t, manual = {}, feedback = "", draft = false) {
  const parts = t.paper.map((q) => {
    const v = t.answers[q.id]?.value;
    if (q.options.length)
      return {
        marks:
          v?.length === q.key.length && q.key.every((k) => v.includes(k))
            ? q.marks
            : 0,
      };
    if (!v?.trim()) return { marks: 0 };
    const g = manual[q.id] || {};
    must(
      g.marks == null ||
        (Number.isInteger(g.marks) && g.marks >= 0 && g.marks <= q.marks),
      "Marks outside question range",
    );
    return {
      manual: true,
      marks: g.marks ?? null,
      feedback: parse(z.string().max(4000), g.feedback || ""),
    };
  });
  const complete = !draft && parts.every((g) => g.marks !== null);
  return {
    parts,
    feedback,
    complete,
    total: complete ? parts.reduce((n, g) => n + g.marks, 0) : null,
  };
}
export async function finish(db, t, actor) {
  if (t.submitted) return t;
  const ts = await now(db),
    expired = ts >= t.deadline;
  const g = grade(t);
  if (g.complete) g.evaluated = ts;
  const saved = await row(
    db,
    "UPDATE exam_attempts SET submitted=least($2,deadline),timeout=$2>=deadline,grade=$3,revision=revision+1 WHERE id=$1 AND submitted IS NULL RETURNING *",
    [t.id, ts, g],
  );
  if (saved) {
    await event(db, actor, expired ? "Timed out" : "Submitted", t.exam, t.id);
    if (g.complete) await event(db, null, "Auto-evaluated", t.exam, t.id);
  }
  return saved;
}
export async function sweep() {
  await transaction(async (db) => {
    const due = await db.query(
      "SELECT * FROM exam_attempts WHERE submitted IS NULL AND deadline<=clock_timestamp() ORDER BY deadline LIMIT 50 FOR UPDATE SKIP LOCKED",
    );
    for (const t of due.rows) await finish(db, t, null);
  });
}
if (pool && env.NODE_ENV === "development") {
  const run = () =>
    sweep().catch(() =>
      console.warn("Assessment expiry reconciliation unavailable"),
    );
  setInterval(run, 15000).unref();
}
export function clean(t) {
  return {
    id: t.id,
    num: t.num,
    started: t.started,
    deadline: t.deadline,
    submitted: t.submitted,
    timeout: t.timeout,
    revision: t.revision,
    result: t.result,
    complete: t.grade?.complete,
  };
}
export function safePaper(t) {
  return t.paper.map(({ id, type, prompt, options, marks }) => ({
    id,
    type,
    prompt,
    options,
    marks,
  }));
}
