import { options, validTarget, row } from "../assignments/policy.js";
import { z } from "zod";
import {
  event,
  must,
  parse,
  target,
  question,
  config,
  score,
  clean,
  now,
} from "./engine.js";
const joins = ` JOIN courses c ON c.id=a.course_id JOIN subjects s ON s.id=a.subject_id JOIN users u ON u.id=a.faculty_id LEFT JOIN batches b ON b.id=a.batch_id LEFT JOIN modules m ON m.id=a.module_id LEFT JOIN topics t ON t.id=a.topic_id `;
const labels =
  "c.title course,s.name subject,b.name batch,u.full_name faculty,m.name module,t.name topic";
const faculty = `a.faculty_id=$1 AND EXISTS(SELECT 1 FROM faculty_assignments f WHERE f.faculty_id=$1 AND f.ended_at IS NULL AND f.course_id=a.course_id AND (f.subject_id IS NULL OR f.subject_id=a.subject_id) AND (f.batch_id IS NULL OR f.batch_id=a.batch_id))`;
const audience = `SELECT o.id enrollment,o.user_id,st.full_name student,sp.student_id FROM checkout_orders o JOIN payments p ON p.order_id=o.id JOIN enrollments e ON e.order_id=o.id JOIN users st ON st.id=o.user_id JOIN student_profiles sp ON sp.user_id=st.id
WHERE o.course_id=a.course_id AND e.valid_until>clock_timestamp() AND st.status='ACTIVE' AND st.verified_at IS NOT NULL AND (a.batch_id IS NULL OR (o.batch_id=a.batch_id AND EXISTS(SELECT 1 FROM student_batch_changes x WHERE x.order_id=o.id)))`;
export async function exams(db, user, id = null) {
  const student = user.role === "STUDENT";
  const sql = `SELECT a.*,${labels},${student ? "member.enrollment" : "null AS enrollment"} FROM assessments a ${joins}
 ${student ? "JOIN LATERAL (" + audience + " AND st.id=$1) member ON true" : ""}
 WHERE ($2::uuid IS NULL OR a.id=$2) AND ${student ? "a.status IN ('Published','Closed') AND c.status<>'ARCHIVED' AND NOT s.archived AND NOT coalesce(m.archived,false) AND NOT coalesce(t.archived,false)" : user.role === "ADMIN" ? "$1::uuid IS NOT NULL" : faculty}
 ORDER BY opens DESC`;
  return (await db.query(sql, [user.id, id])).rows;
}
export async function bank(db, user) {
  return (
    await db.query(
      `SELECT a.*,${labels},ARRAY(SELECT DISTINCT x.config->>'title' FROM assessments x WHERE x.paper @> jsonb_build_array(jsonb_build_object('id',a.id))) AS usage FROM exam_questions a ${joins} WHERE ${faculty} ORDER BY a.updated_at DESC`,
      [user.id],
    )
  ).rows;
}
export async function create(db, user, body, kind) {
  const bankItem = kind === "question";
  const v = parse(
    z.strictObject({
      ...target,
      id: z.uuid().optional(),
      revision: z.number().int().optional(),
      ...(bankItem
        ? { body: question, archived: z.boolean() }
        : {
            config,
            opens: z.iso.datetime(),
            ends: z.iso.datetime(),
            paper: z
              .array(
                z.strictObject({
                  id: z.uuid(),
                  revision: z.number().int(),
                  marks: score.positive(),
                }),
              )
              .min(1)
              .max(200),
          }),
    }),
    body,
  );
  await validTarget(db, user, v);
  let old;
  if (v.id) {
    old = must(
      (bankItem ? await bank(db, user) : await exams(db, user, v.id)).find(
        (x) => x.id === v.id,
      ),
      "Unavailable",
      404,
    );
    must(
      old.revision === v.revision &&
        !old.archived &&
        (bankItem || old.status === "Draft"),
      "Refresh before editing a current draft.",
    );
  }
  const fields = {
    faculty_id: user.id,
    ...Object.fromEntries(Object.keys(target).map((k) => [k, v[k]])),
  };
  if (bankItem) Object.assign(fields, { body: v.body, archived: v.archived });
  else {
    const questions = await bank(db, user);
    const paper = v.paper.map((p) => {
      const q = questions.find(
        (x) => x.id === p.id && !x.archived && x.revision === p.revision,
      );
      must(
        q &&
          ["course_id", "subject_id"].every((k) => q[k] === v[k]) &&
          (!q.batch_id || q.batch_id === v.batch_id) &&
          (!v.module_id || q.module_id === v.module_id) &&
          (!v.topic_id || q.topic_id === v.topic_id),
        "Select current questions matching this scope.",
      );
      return { ...q.body, ...p };
    });
    const total = paper.reduce((sum, q) => sum + q.marks, 0);
    must(
      new Set(paper.map((q) => q.id)).size === paper.length &&
        v.config.total === total &&
        v.config.pass <= total &&
        (v.config.kind !== "Exam" || v.config.pass !== null),
      "Check duplicate questions, total and passing marks.",
    );
    must(
      Date.parse(v.ends) - Date.parse(v.opens) >= v.config.minutes * 60000,
      "Window must accommodate the configured duration.",
    );
    Object.assign(fields, {
      paper: JSON.stringify(paper),
      config: v.config,
      opens: v.opens,
      ends: v.ends,
    });
  }
  const keys = Object.keys(fields),
    args = Object.values(fields),
    table = bankItem ? "exam_questions" : "assessments";
  const sql = old
    ? "UPDATE " +
      table +
      " SET " +
      keys.map((k, i) => k + "=$" + (i + 1)).join(",") +
      ",revision=revision+1,updated_at=now() WHERE id=$" +
      args.push(old.id)
    : "INSERT INTO " +
      table +
      "(" +
      keys.join(",") +
      ") VALUES(" +
      keys.map((_, i) => "$" + (i + 1)).join(",") +
      ")";
  const saved = await row(db, sql + " RETURNING *", args);
  await event(
    db,
    user.id,
    bankItem
      ? v.archived
        ? "Question archived"
        : "Question saved"
      : "Draft saved",
    bankItem ? null : saved.id,
    null,
    saved,
    bankItem ? saved.id : null,
  );
  return { id: saved.id };
}
export async function records(db, a, student) {
  const rows = (
    await db.query(
      `SELECT o.id enrollment,u.full_name student,sp.student_id,coalesce(g.extra,0) extra, member.enrollment IS NOT NULL eligible
 FROM assessments a JOIN checkout_orders o ON o.course_id=a.course_id JOIN users u ON u.id=o.user_id JOIN student_profiles sp ON sp.user_id=u.id
 LEFT JOIN LATERAL (${audience}) member ON member.enrollment=o.id
 LEFT JOIN exam_grants g ON g.exam=a.id AND g.enrollment=o.id WHERE a.id=$1 AND ($2::uuid IS NULL OR o.id=$2)
 AND (member.enrollment IS NOT NULL OR EXISTS(SELECT 1 FROM exam_attempts x WHERE x.exam=a.id AND x.enrollment=o.id))`,
      [a.id, a.enrollment],
    )
  ).rows;
  const runs = (
    await db.query(
      "SELECT * FROM exam_attempts WHERE exam=$1 AND ($2::uuid IS NULL OR enrollment=$2) ORDER BY num DESC",
      [a.id, a.enrollment],
    )
  ).rows;
  return rows.map((r) => ({
    ...r,
    attempts: runs
      .filter((t) => t.enrollment === r.enrollment)
      .map((t) => (student || !t.submitted ? clean(t) : t)),
  }));
}
export async function dashboard(db, user, id) {
  const student = user.role === "STUDENT",
    list = await exams(db, user, id);
  if (id) must(list.length, "Assessment unavailable", 404);
  for (const a of list) {
    a.rows = await records(db, a, student);
    a.types = a.paper.map((q) => q.type);
    if (student) delete a.paper;
    else if (!id) {
      if (a.status !== "Draft") delete a.paper;
      for (const r of a.rows) r.attempts = r.attempts.map(clean);
    }
  }
  const data = { list, now: await now(db) };
  if (!student) {
    data.events = (
      await db.query(
        `SELECT e.action,e.at,e.exam,u.full_name actor,${id ? "e.details" : "NULL AS details"} FROM exam_events e LEFT JOIN users u ON u.id=e.actor WHERE e.exam=ANY($1::uuid[]) ORDER BY e.id DESC LIMIT 100`,
        [list.map((a) => a.id)],
      )
    ).rows;
    if (user.role === "FACULTY" && !id) {
      data.scope = await options(db, user);
      data.bank = await bank(db, user);
    }
  }
  return data;
}
