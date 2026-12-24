import { z } from "zod";
import {
  parse,
  id,
  rev,
  need,
  check,
  row,
  validTarget,
  participant,
  log,
  write,
} from "./policy.js";

const date = z.iso.datetime({ offset: true });
const required = (n) => z.string().trim().min(1).max(n);
const fields = {
  title: required(200),
  description: required(4000),
  instructions: required(24000),
  course_id: id,
  subject_id: id,
  module_id: id.nullable(),
  topic_id: id.nullable(),
  batch_id: id.nullable(),
  maximum: z.number().positive(),
  available_at: date,
  due_at: date,
  formats: z
    .array(z.enum(["text", "pdf", "docx", "pptx", "txt", "jpg", "png"]))
    .min(1)
    .max(7),
  allow_late: z.boolean(),
  allow_retry: z.boolean(),
};
export function unchanged(a, revision) {
  check(
    a.revision === revision && a.status !== "ARCHIVED",
    "This assignment changed or was archived. Refresh before continuing.",
  );
}
export async function editable(db, a) {
  check(a.status === "DRAFT", "Only drafts can be edited.");
  check(
    !(await row(
      db,
      "SELECT 1 FROM assignment_work WHERE assignment_id=$1 LIMIT 1",
      [a.id],
    )),
    "Work already exists. Only deadline extensions and status changes are available.",
  );
}
export function save(req) {
  const input = parse(
    z.strictObject(req.params.id ? { ...fields, revision: rev } : fields),
    req.body,
  );
  check(
    Date.parse(input.due_at) > Date.parse(input.available_at),
    "Choose a deadline after availability.",
  );
  return write(req, async (db, a) => {
    if (a) {
      unchanged(a, input.revision);
      await editable(db, a);
    }
    await validTarget(db, req.user, input);
    const keys = Object.keys(fields);
    const params = keys.map((k) => input[k]);
    const sql = a
      ? "UPDATE assignments SET " +
        keys.map((k, i) => k + "=$" + (i + 1)).join(",") +
        ",updated_at=now(),revision=revision+1 WHERE id=$" +
        params.push(a.id)
      : "INSERT INTO assignments(" +
        keys.join(",") +
        ",faculty_id) VALUES(" +
        keys.map((_, i) => "$" + (i + 1)).join(",") +
        ",$" +
        params.push(req.user.id) +
        ")";
    const result = await row(db, sql + " RETURNING *", params);
    await log(db, req, result, a ? "edited" : "created", null, result);
    return { id: result.id, message: "Draft saved." };
  });
}
export function change(req) {
  const v = parse(
    z.strictObject({
      revision: rev,
      status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED", "CLOSED", "EXTEND"]),
      due_at: date.optional(),
    }),
    req.body,
  );
  return write(req, async (db, a) => {
    unchanged(a, v.revision);
    const extend = v.status === "EXTEND";
    if (extend) {
      check(
        v.due_at &&
          Date.parse(v.due_at) > a.due_at.getTime() &&
          Date.parse(v.due_at) > a.server_now.getTime(),
        "Extensions must move the deadline forward into the future.",
      );
    } else {
      const allowed = {
        DRAFT: ["PUBLISHED", "ARCHIVED"],
        PUBLISHED: ["DRAFT", "CLOSED", "ARCHIVED"],
        CLOSED: ["PUBLISHED", "ARCHIVED"],
      };
      check(allowed[a.status].includes(v.status), "Status change unavailable.");
      if (v.status === "PUBLISHED") await validTarget(db, req.user, a);
    }
    const result = await row(
      db,
      `UPDATE assignments SET status=$2,due_at=$3,revision=revision+1,updated_at=clock_timestamp(),
 published_at=CASE WHEN $4 THEN clock_timestamp() ELSE published_at END WHERE id=$1 RETURNING *`,
      [
        a.id,
        extend ? a.status : v.status,
        extend ? v.due_at : a.due_at,
        v.status === "PUBLISHED",
      ],
    );
    await log(
      db,
      req,
      a,
      extend
        ? "extended"
        : v.status === "DRAFT"
          ? "unpublished"
          : v.status.toLowerCase(),
      null,
      { revision: result.revision, due_at: result.due_at },
    );
    return { message: "Assignment updated." };
  });
}
export function writable(a, entry) {
  return (
    a.status === "PUBLISHED" &&
    entry.eligible &&
    (!entry.work_id || entry.revised_due) &&
    (entry.deadline >= a.server_now || (!entry.work_id && a.allow_late))
  );
}
export function draft(req) {
  const v = parse(
    z.strictObject({
      version: rev,
      revision: z.number().int().nonnegative(),
      answer: z.string().trim().max(50000),
      notes: z.string().trim().max(4000),
    }),
    req.body,
  );
  return write(req, async (db, a) => {
    const { entry, history } = await participant(db, req, a);
    check(
      writable(a, entry),
      "Submission closed or a new Faculty request is required.",
    );
    check(
      !v.answer || a.formats.includes("text"),
      "This assignment requires a file.",
    );
    const version = (entry.version || 0) + 1;
    const prior = history.find((w) => !w.submitted_at);
    check(
      v.version === version && v.revision === (prior?.revision || 0),
      "Draft changed. Reload before saving.",
    );
    const result = prior
      ? await row(
          db,
          "UPDATE assignment_work SET answer=$1,notes=$2,updated_at=now(),revision=revision+1 WHERE id=$3 RETURNING id",
          [v.answer, v.notes, prior.id],
        )
      : await row(
          db,
          "INSERT INTO assignment_work(assignment_id,order_id,version,answer,notes) VALUES($1,$2,$3,$4,$5) RETURNING id",
          [a.id, entry.order_id, version, v.answer, v.notes],
        );
    return { message: "Private draft saved.", id: result.id };
  });
}
export function finalize(req) {
  const v = parse(
    z.strictObject({ work: id, revision: rev, assignment_revision: rev }),
    req.body,
  );
  return write(req, async (db, a) => {
    const { entry, history } = await participant(db, req, a);
    const work = need(history.find((w) => w.id === v.work));
    const confirm = (w) => ({
      id: w.id,
      version: w.version,
      submitted_at: w.submitted_at,
      late: w.late,
      message: "Version " + w.version + " submitted.",
    });
    if (work.submitted_at) return confirm(work);
    unchanged(a, v.assignment_revision);
    check(
      writable(a, entry) &&
        work.version === (entry.version || 0) + 1 &&
        work.revision === v.revision,
      "Deadline passed, draft changed or submission not authorized.",
    );
    check(
      work.answer || work.files.length,
      "Add an answer or complete a permitted file upload first.",
    );
    const result = await row(
      db,
      `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() ts)
 UPDATE assignment_work SET submitted_at=ts,updated_at=ts,deadline=$2,late=ts>$2
 FROM stamp WHERE id=$1 AND submitted_at IS NULL AND (ts<=$2 OR $3)
 AND EXISTS(SELECT 1 FROM enrollments e WHERE e.order_id=assignment_work.order_id AND e.valid_until>ts) RETURNING assignment_work.*`,
      [work.id, entry.deadline, a.allow_late && !entry.work_id],
    );
    check(result, "Deadline or course access expired.");
    await log(
      db,
      req,
      a,
      work.version > 1 ? "resubmitted" : "submitted",
      work.id,
      { version: work.version, late: result.late },
    );
    return confirm(result);
  });
}
export function evaluate(req) {
  const common = {
    work: id,
    revision: z.number().int().nonnegative(),
    feedback: required(8000),
  };
  const v = parse(
    z.discriminatedUnion("action", [
      z.strictObject({
        ...common,
        action: z.literal("request"),
        reason: required(2000),
        due_at: date,
      }),
      z.strictObject({
        ...common,
        action: z.literal("draft"),
        marks: z.number().nonnegative(),
      }),
      z.strictObject({
        ...common,
        action: z.literal("release"),
        marks: z.number().nonnegative(),
      }),
    ]),
    req.body,
  );
  return write(req, async (db, a) => {
    check(
      ["PUBLISHED", "CLOSED"].includes(a.status),
      "Only published or closed assignments may be graded.",
    );
    const { entry, history } = await participant(db, req, a);
    const w = need(history[0]);
    const prior = w.evaluations[0];
    check(
      w.id === v.work &&
        w.submitted_at &&
        !w.requested_at &&
        (prior?.revision || 0) === v.revision,
      "Submission or result changed. Refresh before continuing.",
    );
    if (v.action === "request") {
      check(
        a.allow_retry && a.status === "PUBLISHED" && entry.eligible,
        "Resubmission is not available for this assignment or Student.",
      );
      check(
        await row(
          db,
          `INSERT INTO assignment_requests(work_id,faculty_id,reason,feedback,due_at)
 SELECT $1,$2,$3,$4,$5 WHERE $5::timestamptz>clock_timestamp() RETURNING work_id`,
          [w.id, req.user.id, v.reason, v.feedback, v.due_at],
        ),
        "Choose a future revised deadline.",
      );
      await log(db, req, a, "revision_requested", w.id, { due_at: v.due_at });
      return { message: "One revised submission requested." };
    }
    check(v.marks <= Number(a.maximum), "Marks exceed the maximum.");
    const release = v.action === "release";
    check(
      !prior?.released_at || release,
      "Correct a released grade with a new release.",
    );
    const result = await row(
      db,
      `INSERT INTO assignment_evaluations(assignment_id,work_id,evaluator_id,revision,maximum,marks,feedback,released_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $8 THEN clock_timestamp() END) RETURNING id`,
      [
        a.id,
        w.id,
        req.user.id,
        v.revision + 1,
        a.maximum,
        v.marks,
        v.feedback,
        release,
      ],
    );
    await log(
      db,
      req,
      a,
      release ? (prior?.released_at ? "corrected" : "released") : "grade_draft",
      w.id,
      { evaluation: result.id },
    );
    return {
      message: release ? "Result released." : "Evaluation draft saved.",
    };
  });
}
