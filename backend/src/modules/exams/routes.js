import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { transaction } from "../../common/auth.js";
import { role, lockActor } from "../../middleware/access.js";
import { row, validTarget } from "../assignments/policy.js";
import { create, exams, records, dashboard } from "./data.js";
import {
  answers,
  grade,
  clean,
  finish,
  shuffle,
  must,
  uuid,
  parse,
  now,
  event,
  safePaper,
  sweep,
} from "./engine.js";

export const assessments = Router();
async function student(db, user, a, v) {
  const args = [a.id, a.enrollment];
  if (v.action === "start") {
    const runs = (
      await db.query(
        "SELECT * FROM exam_attempts WHERE exam=$1 AND enrollment=$2 ORDER BY num DESC FOR UPDATE",
        args,
      )
    ).rows;
    const last = runs[0];
    if (last && !last.submitted) return { id: last.id };
    const extra =
      (
        await row(
          db,
          "SELECT extra FROM exam_grants WHERE exam=$1 AND enrollment=$2",
          args,
        )
      )?.extra || 0;
    must(
      v.number === runs.length + 1 && runs.length < a.config.limit + extra,
      "Refresh attempt history or check your attempt limit.",
    );
    const paper = structuredClone(a.paper);
    if (a.config.shuffle) shuffle(paper);
    if (a.config.mix) for (const q of paper) shuffle(q.options);
    const t = await row(
      db,
      `WITH stamp AS MATERIALIZED(SELECT clock_timestamp() ts)
 INSERT INTO exam_attempts(exam,enrollment,num,started,deadline,paper)
 SELECT id,$2,$3,ts,least(ends,ts+make_interval(mins=>$4)),$5 FROM assessments,stamp
 WHERE id=$1 AND status='Published' AND ts>=opens AND ts<ends RETURNING id`,
      [...args, v.number, a.config.minutes, JSON.stringify(paper)],
    );
    must(t, "Outside availability window.");
    await event(db, user.id, "Started", a.id, t.id);
    return t;
  }
  let t = must(
    await row(
      db,
      "SELECT * FROM exam_attempts WHERE exam=$1 AND enrollment=$2 AND id=$3 FOR UPDATE",
      [...args, uuid(v.id)],
    ),
    "Attempt unavailable",
    404,
  );
  if (!t.submitted && (await now(db)) >= t.deadline)
    t = await finish(db, t, null);
  if (t.submitted) return clean(t);
  if (v.action === "resume")
    return {
      ...clean(t),
      questions: safePaper(t),
      answers: t.answers,
      now: await now(db),
    };
  must(
    t.revision === v.revision,
    "Another tab changed this attempt. Reload before continuing.",
  );
  if (v.action === "submit") return clean(await finish(db, t, user.id));
  must(v.action === "save", "Invalid action", 400);
  const input = answers(t.paper, v.answers);
  const saved = await row(
    db,
    "UPDATE exam_attempts SET answers=$2,revision=revision+1 WHERE id=$1 AND submitted IS NULL AND deadline>clock_timestamp() RETURNING revision,clock_timestamp() AS now",
    [t.id, input],
  );
  return saved || clean(await finish(db, t, null));
}
async function faculty(db, user, a, v) {
  const runs = (
    await db.query(
      "SELECT * FROM exam_attempts WHERE exam=$1 ORDER BY num FOR UPDATE",
      [a.id],
    )
  ).rows;
  const ts = await now(db);
  const log = (action, t, details) =>
    event(db, user.id, action, a.id, t?.id, details);
  if (v.action === "status") {
    must(
      a.revision === v.revision && !runs.some((t) => !t.submitted),
      "Refresh or wait for active attempts.",
    );
    const allowed = {
      Draft: ["Published", "Archived"],
      Published: runs.length ? ["Closed"] : ["Draft", "Closed"],
      Closed: ["Archived"],
    };
    must(allowed[a.status]?.includes(v.status), "Invalid status change.");
    if (v.status === "Published") {
      await validTarget(db, user, a);
      must(a.ends > ts, "Schedule a future close.");
      const keys = a.paper.map((q) => q.id);
      must(
        !(await row(
          db,
          `SELECT 1 FROM assessments x CROSS JOIN LATERAL jsonb_array_elements(x.paper) q WHERE x.id<>$1 AND x.status<>'Draft' AND q->>'id'=ANY($2::text[]) AND (
 (x.config->>'keys'='true' AND (x.status<>'Published' OR x.ends<$3))
 OR ($4 AND x.status='Published' AND x.ends>=$3)) LIMIT 1`,
          [a.id, keys, a.ends, a.config.keys],
        )),
        "Overlapping answer disclosure. Disable keys or choose different questions.",
      );
    }
    await db.query(
      "UPDATE assessments SET status=$2,revision=revision+1,updated_at=now() WHERE id=$1",
      [a.id, v.status],
    );
    await log(v.status, null, {
      opens: a.opens,
      ends: a.ends,
      revision: a.revision + 1,
    });
    return { ok: true };
  }
  must(["Published", "Closed"].includes(a.status), "Assessment locked.");
  if (v.action === "grant") {
    const member = (await records(db, a, false)).find(
      (r) => r.enrollment === v.enrollment,
    );
    must(
      member?.eligible &&
        a.config.extra &&
        a.status === "Published" &&
        ts < a.ends &&
        member.extra === v.extra &&
        member.attempts.length === a.config.limit + member.extra &&
        member.attempts.every((t) => t.submitted),
      "Additional attempt unavailable.",
    );
    await db.query(
      "INSERT INTO exam_grants VALUES($1,$2,1) ON CONFLICT(exam,enrollment) DO UPDATE SET extra=exam_grants.extra+1",
      [a.id, v.enrollment],
    );
    await log("Retake authorized", null, { enrollment: v.enrollment });
    return { ok: true };
  }
  const t = runs.find((t) => t.id === v.id);
  if (v.action === "grade") {
    must(
      t?.submitted && t.revision === v.revision,
      "Refresh this submitted attempt.",
    );
    const g = grade(
      t,
      parse(
        z.record(
          z.string(),
          z.object({
            marks: z.number().int().nullable(),
            feedback: z.string(),
          }),
        ),
        v.manual,
      ),
      parse(z.string().max(4000), v.feedback),
      v.draft === true,
    );
    must(
      v.draft === true || g.complete,
      "Grade every written answer before completion.",
    );
    if (t.grade.complete)
      must(
        typeof v.reason === "string" && v.reason.trim(),
        "Give a correction reason.",
      );
    g.evaluated = ts;
    await db.query(
      "UPDATE exam_attempts SET grade=$2,revision=revision+1 WHERE id=$1",
      [t.id, g],
    );
    await log(g.complete ? "Evaluation completed" : "Grade draft", t, {
      previous: t.grade,
      grade: g,
      reason: v.reason,
    });
    return { ok: true };
  }
  must(
    ["release", "bulk"].includes(v.action) &&
      (a.status === "Closed" || ts >= a.ends),
    "Results release after closing.",
  );
  if (a.config.keys)
    must(
      !(await row(
        db,
        `SELECT 1 FROM assessments x CROSS JOIN LATERAL jsonb_array_elements(x.paper) q WHERE x.id<>$1 AND x.status='Published' AND x.ends>clock_timestamp() AND q->>'id'=ANY($2::text[]) LIMIT 1`,
        [a.id, a.paper.map((q) => q.id)],
      )),
      "Another paper still uses these questions.",
    );
  const ready = runs.filter(
    (x) =>
      x.grade?.complete &&
      (v.action === "bulk"
        ? !x.result
        : x === t &&
          x.revision === v.revision &&
          x.result?.version !== x.revision),
  );
  must(ready.length, "No completed unreleased result selected.");
  for (const x of ready) {
    const result = {
      ...x.grade,
      version: x.revision,
      released: ts,
      percent: Number(((100 * x.grade.total) / a.config.total).toFixed(2)),
      outcome:
        a.config.pass === null
          ? "No threshold"
          : x.grade.total >= a.config.pass
            ? "Pass"
            : "Fail",
      questions: safePaper(x).map((q, i) => ({
        ...q,
        ...(a.config.keys
          ? { key: x.paper[i].key, explanation: x.paper[i].explanation }
          : {}),
      })),
    };
    await db.query("UPDATE exam_attempts SET result=$2 WHERE id=$1", [
      x.id,
      result,
    ]);
    await log("Result published", x, { previous: x.result, result });
  }
  return { ok: true };
}
for (const name of ["admin", "faculty", "student"]) {
  const r = Router();
  assessments.use(
    "/" + name + "/assessments",
    role(name.toUpperCase()),
    (req, res, next) => {
      must(env.NODE_ENV === "development", "Development only", 503);
      next();
    },
    r,
  );
  r.get(["/", "/:id"], async (req, res) => {
    await sweep();
    res.json({
      data: await dashboard(
        pool,
        req.user,
        req.params.id ? uuid(req.params.id) : null,
      ),
    });
  });
  if (name === "admin") continue;
  r.post("/:id", async (req, res) => {
    const data = await transaction(async (db) => {
      await lockActor(db, req);
      await db.query("SELECT pg_advisory_xact_lock(704203)");
      const key = req.params.id;
      if (name === "faculty" && ["question", "paper"].includes(key))
        return create(db, req.user, req.body, key);
      const a = must(
        (await exams(db, req.user, uuid(key)))[0],
        "Assessment unavailable",
        404,
      );
      const v = parse(z.record(z.string(), z.unknown()), req.body);
      return name === "student"
        ? student(db, req.user, a, v)
        : faculty(db, req.user, a, v);
    });
    res.json({ data });
  });
}
