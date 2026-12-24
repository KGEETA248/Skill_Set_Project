import { z } from "zod";
import { audit, transaction, fail } from "../../common/auth.js";
import { lockActor } from "../../middleware/access.js";
import { pool } from "../../config/database.js";
export const id = z.uuid(),
  rev = z.number().int().positive();
export function parse(schema, value) {
  const r = schema.safeParse(value);
  if (!r.success)
    fail(
      400,
      "ASSIGNMENT_INPUT",
      "Check " +
        (r.error.issues[0].path.join(".") || "the submitted fields") +
        ".",
    );
  return r.data;
}
export function need(
  ok,
  msg = "Assignment or submission unavailable.",
  code = 404,
) {
  if (!ok) fail(code, "ASSIGNMENT", msg);
  return ok;
}
export const check = (ok, message) => need(ok, message, 409);
export const row = async (db, sql, params) =>
  (await db.query(sql, params)).rows[0];
const assigned = `EXISTS(SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id=$1 AND fa.ended_at IS NULL AND fa.course_id=c.id
 AND (fa.subject_id IS NULL OR fa.subject_id=s.id) AND (fa.batch_id IS NULL OR fa.batch_id=b.id))`;
export async function options(db, user) {
  const paths = (
    await db.query(
      `SELECT c.id course_id,c.title course,s.id subject_id,s.name subject,b.id batch_id,b.name batch
 FROM courses c JOIN subjects s ON s.course_id=c.id
 CROSS JOIN LATERAL (SELECT id,name FROM batches WHERE course_id=c.id AND status IN ('ACTIVE','UPCOMING') UNION ALL SELECT NULL,NULL) b
 WHERE c.status<>'ARCHIVED' AND NOT s.archived AND ${assigned} ORDER BY c.title,s.position,b.name`,
      [user.id],
    )
  ).rows;
  const modules = (
    await db.query(
      `SELECT m.id,m.name,m.subject_id, coalesce((SELECT json_agg(json_build_object('id',t.id,'name',t.name) ORDER BY t.position) FROM topics t WHERE t.module_id=m.id AND NOT t.archived),'[]') topics
 FROM modules m WHERE m.subject_id=ANY($1::uuid[]) AND NOT m.archived ORDER BY m.position`,
      [paths.map((p) => p.subject_id)],
    )
  ).rows;
  return { paths, modules };
}
export async function validTarget(db, user, a) {
  const { paths, modules } = await options(db, user);
  need(
    paths.some(
      (p) =>
        p.course_id === a.course_id &&
        p.subject_id === a.subject_id &&
        p.batch_id === a.batch_id,
    ),
    "Choose an open course, subject and audience in your teaching scope.",
    403,
  );
  const m = modules.find(
    (m) => m.id === a.module_id && m.subject_id === a.subject_id,
  );
  check(
    (!a.module_id || m) &&
      (!a.topic_id || m?.topics.some((t) => t.id === a.topic_id)),
    "Module or topic does not match.",
  );
}
const eligible = `e.valid_until>clock_timestamp() AND st.status='ACTIVE' AND st.verified_at IS NOT NULL
 AND (a.batch_id IS NULL OR (a.batch_id=o.batch_id AND EXISTS(SELECT 1 FROM student_batch_changes x WHERE x.order_id=o.id)))`;
const paid = `checkout_orders o JOIN payments p ON p.order_id=o.id JOIN enrollments e ON e.order_id=o.id JOIN users st ON st.id=o.user_id`;
const scoped = `WITH tasks AS (
 SELECT a.*,c.title course,s.name subject,m.name module,t.name topic,b.name batch,u.full_name faculty,
 clock_timestamp() server_now, greatest(a.published_at,a.available_at) assigned_at
 FROM assignments a JOIN courses c ON c.id=a.course_id JOIN subjects s ON s.id=a.subject_id
 LEFT JOIN modules m ON m.id=a.module_id LEFT JOIN topics t ON t.id=a.topic_id LEFT JOIN batches b ON b.id=a.batch_id JOIN users u ON u.id=a.faculty_id
 WHERE ($3::uuid IS NULL OR a.id=$3) AND (
 $2='ADMIN' OR ($2='FACULTY' AND a.faculty_id=$1 AND ${assigned})
 OR ($2='STUDENT' AND a.status IN ('PUBLISHED','CLOSED') AND a.available_at<=clock_timestamp()
 AND c.status<>'ARCHIVED' AND NOT s.archived AND NOT coalesce(m.archived,false) AND NOT coalesce(t.archived,false)
 AND EXISTS(SELECT 1 FROM ${paid} WHERE o.user_id=$1 AND o.course_id=a.course_id AND ${eligible}))))`;
export async function tasks(db, user, key = null) {
  return (
    await db.query(scoped + " SELECT * FROM tasks ORDER BY due_at,id", [
      user.id,
      user.role,
      key,
    ])
  ).rows;
}
export async function task(db, req) {
  return need((await tasks(db, req.user, parse(id, req.params.id)))[0]);
}
export async function roster(db, user, key = null) {
  const result = await db.query(
    scoped +
      ` SELECT a.id assignment_id,o.id order_id,st.full_name student,sp.student_id,
 CASE WHEN bc.order_id IS NOT NULL AND (a.batch_id IS NULL OR a.batch_id=o.batch_id OR $2='ADMIN') THEN actual.name END allocated_batch,
 (a.status IN ('PUBLISHED','CLOSED') AND a.available_at<=clock_timestamp() AND ${eligible}) eligible,w.id work_id,w.version,w.submitted_at,w.late,r.due_at revised_due,coalesce(r.due_at,a.due_at) deadline,
 grade.marks,grade.released_at,grade.feedback,
 CASE WHEN r.work_id IS NOT NULL THEN 'Resubmission required' WHEN grade.released_at IS NOT NULL THEN 'Evaluated'
 WHEN w.id IS NOT NULL THEN 'Awaiting evaluation' WHEN a.due_at<clock_timestamp() OR a.status='CLOSED' THEN 'Missing' ELSE 'Pending' END state
 FROM tasks a JOIN ${paid} ON o.course_id=a.course_id JOIN student_profiles sp ON sp.user_id=o.user_id
 LEFT JOIN student_batch_changes bc ON bc.order_id=o.id AND bc.revision=1 LEFT JOIN batches actual ON actual.id=o.batch_id
 LEFT JOIN LATERAL (SELECT * FROM assignment_work WHERE assignment_id=a.id AND order_id=o.id AND submitted_at IS NOT NULL ORDER BY version DESC LIMIT 1) w ON true
 LEFT JOIN assignment_requests r ON r.work_id=w.id
 LEFT JOIN LATERAL (SELECT * FROM assignment_evaluations WHERE work_id=w.id AND released_at IS NOT NULL ORDER BY revision DESC LIMIT 1) grade ON true
 WHERE ($2<>'STUDENT' OR st.id=$1) AND ((${eligible} AND a.status IN ('PUBLISHED','CLOSED') AND a.available_at<=clock_timestamp())
 OR (w.id IS NOT NULL AND $2<>'STUDENT')) ORDER BY st.full_name,o.id`,
    [user.id, user.role, key],
  );
  return result.rows;
}
export async function participant(db, req, a) {
  const order =
    req.user.role === "STUDENT" ? null : parse(id, req.params.order);
  const entry = need(
    (await roster(db, req.user, a.id)).find(
      (r) => !order || r.order_id === order,
    ),
  );
  const history = (
    await db.query(
      `SELECT w.*,r.reason,r.feedback request_feedback,r.requested_at,r.due_at revised_due,r.faculty_id requested_by,
 coalesce((SELECT json_agg(x ORDER BY x.revision DESC) FROM assignment_evaluations x WHERE x.work_id=w.id AND ($3 OR x.released_at IS NOT NULL)),'[]') evaluations,
 coalesce((SELECT json_agg(json_build_object('id',f.id,'filename',f.filename,'mime',f.mime,'bytes',f.bytes)) FROM assignment_files f WHERE f.work_id=w.id AND f.retired_at IS NULL),'[]') files
 FROM assignment_work w LEFT JOIN assignment_requests r ON r.work_id=w.id
 WHERE w.assignment_id=$1 AND w.order_id=$2 AND (w.submitted_at IS NOT NULL OR NOT $3) ORDER BY w.version DESC`,
      [a.id, entry.order_id, req.user.role !== "STUDENT"],
    )
  ).rows;
  return { entry, history };
}
export async function log(db, req, a, action, work = null, details = {}) {
  await db.query(
    "INSERT INTO assignment_events(assignment_id,actor_id,action,work_id,details) VALUES($1,$2,$3,$4,$5)",
    [a.id, req.user.id, action, work, details],
  );
  await audit(db, "assignment." + action, a.faculty_id, req.user.id);
}
export function write(req, fn) {
  return transaction(async (db) => {
    await lockActor(db, req);
    // Coordinate draft finalization, scope changes, file swaps and grade revisions.
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const a = req.params.id ? await task(db, req) : null;
    return fn(db, a);
  });
}
export async function activity(user, key = null) {
  return (
    await pool.query(
      scoped +
        ` SELECT a.title,v.action,v.created_at,v.details,u.full_name actor FROM tasks a JOIN assignment_events v ON v.assignment_id=a.id JOIN users u ON u.id=v.actor_id
 ORDER BY v.id DESC LIMIT CASE WHEN $3::uuid IS NULL THEN 12 ELSE NULL END`,
      [user.id, user.role, key],
    )
  ).rows;
}
