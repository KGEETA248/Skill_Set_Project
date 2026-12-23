import { fail } from "../../common/auth.js";
export function requireValue(
  value,
  message = "Content unavailable.",
  status = 404,
) {
  if (!value) fail(status, "LEARNING", message);
  return value;
}
const hierarchy = `topics t JOIN modules m ON m.id=t.module_id JOIN subjects s ON s.id=m.subject_id JOIN courses c ON c.id=s.course_id`;
const active = `NOT t.archived AND NOT m.archived AND NOT s.archived AND c.status<>'ARCHIVED'`;
const labels = `c.id course_id,c.title course,s.id subject_id,s.name subject,m.id module_id,m.name module,t.id topic_id,t.name topic,b.id batch_id,b.name batch`;
const assigned = `EXISTS(SELECT 1 FROM faculty_assignments a WHERE a.faculty_id=$1 AND a.ended_at IS NULL AND a.course_id=c.id AND (a.subject_id IS NULL OR a.subject_id=s.id) AND (a.batch_id IS NULL OR a.batch_id=b.id))`;
export async function hierarchyFor(db, user) {
  const faculty = user.role === "FACULTY";
  const paths = (
    await db.query(
      `SELECT ${labels} FROM ${hierarchy}
 LEFT JOIN LATERAL (SELECT id,name FROM batches WHERE course_id=c.id AND status IN ('ACTIVE','UPCOMING') UNION ALL SELECT NULL,NULL) b ON true
 WHERE ${active} AND ${faculty ? assigned : "b.id IS NULL"} ORDER BY c.title,s.position,m.position,t.position,b.name`,
      faculty ? [user.id] : [],
    )
  ).rows;
  const subjects = (
    await db.query(
      `SELECT c.id course_id,c.title course,s.id subject_id,s.name subject FROM courses c LEFT JOIN subjects s ON s.course_id=c.id AND NOT s.archived WHERE c.status<>'ARCHIVED' ${faculty ? "AND EXISTS(SELECT 1 FROM faculty_assignments a WHERE a.faculty_id=$1 AND a.ended_at IS NULL AND a.course_id=c.id AND (a.subject_id IS NULL OR a.subject_id=s.id))" : ""} ORDER BY c.title,s.position`,
      faculty ? [user.id] : [],
    )
  ).rows;
  return { paths, subjects };
}
export async function enrollment(db, user, id) {
  return requireValue(
    (
      await db.query(
        `SELECT o.id,o.course_id,o.title,e.valid_until,criteria.lessons FROM checkout_orders o JOIN payments p ON p.order_id=o.id JOIN enrollments e ON e.order_id=o.id
 LEFT JOIN LATERAL (SELECT lessons FROM completion_criteria WHERE course_id=o.course_id ORDER BY version DESC LIMIT 1) criteria ON true
 WHERE o.user_id=$1 AND o.id=$2 AND e.valid_until>now()`,
        [user.id, id],
      )
    ).rows[0],
    "This enrollment is unavailable or expired.",
  );
}
export async function list(db, user, { order = null, id = null } = {}) {
  const student = user.role === "STUDENT",
    faculty = user.role === "FACULTY";
  const scope = student
    ? `JOIN checkout_orders o ON o.course_id=c.id AND o.user_id=$1 AND o.id=$2
 JOIN payments pay ON pay.order_id=o.id JOIN enrollments e ON e.order_id=o.id AND e.valid_until>now()
 LEFT JOIN lecture_progress g ON g.file_id=f.id AND g.order_id=o.id`
    : "";
  const policy = student
    ? `${active} AND i.status='PUBLISHED' AND f.id IS NOT NULL
 AND (i.lecture_id IS NULL OR EXISTS(SELECT 1 FROM learning_items parent WHERE parent.id=i.lecture_id AND parent.status='PUBLISHED' AND parent.topic_id=i.topic_id AND parent.batch_id IS NOT DISTINCT FROM i.batch_id))
 AND (i.batch_id IS NULL OR (o.batch_id=i.batch_id AND EXISTS(SELECT 1 FROM student_batch_changes x WHERE x.order_id=o.id)))`
    : faculty
      ? `i.owner_id=$1 AND ${assigned} AND ${active}`
      : "true";
  return (
    await db.query(
      `SELECT ${labels},i.id,i.title,i.description,i.kind,i.sequence,i.downloadable,i.lecture_id,i.status,i.created_at,i.updated_at,i.published_at,i.revision,u.full_name author,
 f.id file_id,f.filename,f.mime,f.bytes,f.duration::float8 duration,
 ${
   student
     ? "g.position::float8 position,g.seconds::float8 seconds,g.last_seen,g.completed_at"
     : `i.owner_id,
 (SELECT json_agg(json_build_object('at',h.recorded_at,'action',h.action,'actor',a.full_name,'revision',h.revision) ORDER BY h.revision DESC) FROM learning_events h JOIN users a ON a.id=h.actor_id WHERE h.item_id=i.id) history,
 (SELECT count(*) FROM lecture_progress g WHERE g.file_id=f.id) started,
 (SELECT count(*) FROM lecture_progress g WHERE g.file_id=f.id AND g.completed_at IS NOT NULL) completed`
 }
 FROM ${hierarchy} JOIN learning_items i ON i.topic_id=t.id JOIN users u ON u.id=i.owner_id
 LEFT JOIN batches b ON b.id=i.batch_id LEFT JOIN learning_files f ON f.item_id=i.id AND f.replaced_at IS NULL
 ${scope} CROSS JOIN (SELECT $1::uuid actor,$2::uuid enrollment_id) context WHERE ($3::uuid IS NULL OR i.id=$3) AND ${policy}
 ORDER BY s.position,m.position,t.position,i.sequence,i.title,i.id`,
      [user.id, order, id],
    )
  ).rows;
}
