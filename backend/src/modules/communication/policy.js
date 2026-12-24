import { z } from "zod";
import { fail, transaction } from "../../common/auth.js";
import { lockActor } from "../../middleware/access.js";
import { limits } from "../learning/storage.js";
export const uuid = z.uuid();
export const numeric = z.string().regex(/^[1-9]\d{0,17}$/);
export const optional = uuid.nullish();
export const priority = z.enum(["NORMAL", "HIGH", "URGENT"]);
export const categories = [
  "Account and Login",
  "Payment and Enrollment",
  "Course Access",
  "Recorded Classes",
  "Digital Library",
  "Assignments",
  "Quizzes and Examinations",
  "Technical Issues",
  "General Enquiry",
];
export const channels = [
  "ACCOUNT",
  "PAYMENT",
  "ENROLLMENT",
  "BATCH",
  "LEARNING",
  "LIBRARY",
  "ASSIGNMENT",
  "EXAMINATION",
  "DOUBT",
  "CHAT",
  "ANNOUNCEMENT",
  "SUPPORT",
  "CERTIFICATE",
  "SYSTEM",
];
export const configurable = ["ENROLLMENT", "BATCH", ...channels.slice(4, -1)];
export function check(x, msg = "Record unavailable.", status = 404) {
  if (!x) fail(status, "COMMUNICATION", msg);
  return x;
}
export function parse(schema, data) {
  const v = schema.safeParse(data);
  check(
    v.success,
    "Check " +
      (v.error?.issues[0]?.path.join(".") || "the required fields") +
      ".",
    400,
  );
  return v.data;
}
export const rows = async (db, q, args = []) => (await db.query(q, args)).rows;
export const one = async (...args) => (await rows(...args))[0];
export const write = (fn) => async (req, res) =>
  res.json({
    data: await transaction(async (db) => {
      await lockActor(db, req);
      return fn(db, req.user, req);
    }),
  });
export const paging = z.object({
  page: z.coerce.number().int().min(0).max(100000).default(0),
  q: z.string().trim().max(100).default(""),
  status: z.string().max(40).default(""),
});
export const active = "u.status='ACTIVE' AND u.verified_at IS NOT NULL";
export const academic = `comm_scope(t.course_id,t.subject_id,t.batch_id,t.module_id,t.topic_id,t.lecture_id) AND studying(t.owner_id,t.course_id,t.batch_id)`;
export const access = `(
 (t.kind='support' AND (u.role='ADMIN' OR u.id=t.owner_id))
 OR (t.kind='chat' AND u.id IN(t.owner_id,t.faculty_id) AND ${academic} AND teaching(t.faculty_id,t.course_id,t.subject_id,t.batch_id))
 OR (t.kind='doubts' AND (u.role='ADMIN' OR (${academic} AND
 (teaching(u.id,t.course_id,t.subject_id,t.batch_id) OR u.id=t.owner_id OR
 (t.visibility<>'PRIVATE' AND studying(u.id,t.course_id,t.batch_id)))))))`;
export const newsScope = `(a.course_id IS NULL OR comm_scope(a.course_id,a.subject_id,a.batch_id))
 AND EXISTS(SELECT 1 FROM users author WHERE author.id=a.owner_id AND author.status='ACTIVE' AND
 (author.role='ADMIN' OR teaching(a.owner_id,a.course_id,a.subject_id,a.batch_id)))`;
export const audience = `${newsScope} AND (a.audience IN ('ALL',u.role) OR a.audience='ACADEMIC' AND studying(u.id,a.course_id,a.batch_id))`;
export const published = `a.status='PUBLISHED' AND a.publish_at<=now() AND (a.expires IS NULL OR a.expires>now())`;
export const canEdit = `(u.role='ADMIN' OR a.owner_id=u.id AND ${newsScope})`;
export const canView = `(${canEdit} OR (${published} AND ${audience}))`;
export async function claim(db, user, file) {
  if (!file) return null;
  check(
    await one(
      db,
      "UPDATE comm_files SET claimed=true WHERE id=$1 AND owner_id=$2 AND NOT claimed RETURNING id",
      [file, user.id],
    ),
    "Choose an unused scanned attachment.",
    409,
  );
  return file;
}
export async function options(db, user) {
  const { id, role } = user;
  const scopes = await rows(
    db,
    `SELECT c.id course_id,c.title course,s.id subject_id,s.name subject,b.id batch_id,b.name batch,
 CASE WHEN $2='STUDENT' THEN (SELECT json_agg(json_build_object('id',u.id,'name',u.full_name) ORDER BY u.full_name) FROM users u WHERE u.role='FACULTY' AND teaching(u.id,c.id,s.id,b.id)) END contacts
 FROM courses c CROSS JOIN LATERAL (SELECT id,name FROM subjects WHERE course_id=c.id AND NOT archived UNION ALL SELECT NULL,NULL) s
 CROSS JOIN LATERAL (SELECT id,name FROM batches WHERE course_id=c.id AND status IN ('ACTIVE','UPCOMING') UNION ALL SELECT NULL,NULL) b
 WHERE c.status<>'ARCHIVED' AND ($2='ADMIN' OR $2='STUDENT' AND studying($1,c.id,b.id) OR $2='FACULTY' AND teaching($1,c.id,s.id,b.id))
 ORDER BY c.title,s.name NULLS FIRST,b.name NULLS FIRST`,
    [id, role],
  );
  const tree =
    role !== "STUDENT"
      ? []
      : await rows(
          db,
          `SELECT m.subject_id,m.id module_id,m.name module,t.id topic_id,t.name topic,i.id lecture_id,i.title lecture,i.batch_id
 FROM modules m LEFT JOIN topics t ON t.module_id=m.id AND NOT t.archived
 LEFT JOIN learning_items i ON i.topic_id=t.id AND i.kind='lecture' AND i.status='PUBLISHED'
 AND EXISTS(SELECT 1 FROM learning_files WHERE item_id=i.id AND replaced_at IS NULL)
 AND (i.batch_id IS NULL OR EXISTS(SELECT 1 FROM comm_members e WHERE e.user_id=$1 AND e.batch_id=i.batch_id))
 WHERE NOT m.archived AND m.subject_id=ANY($2::uuid[]) ORDER BY m.position,t.position,i.sequence`,
          [id, scopes.map((s) => s.subject_id)],
        );
  return {
    scopes,
    tree,
    limit: limits.material,
    categories,
    channels,
    configurable,
    teachers:
      role === "ADMIN"
        ? await rows(
            db,
            "SELECT id,full_name name FROM users WHERE role='FACULTY' ORDER BY full_name",
          )
        : [],
    admins:
      role === "ADMIN"
        ? await rows(
            db,
            "SELECT id,full_name FROM users WHERE role='ADMIN' AND status='ACTIVE' ORDER BY full_name",
          )
        : [],
    orders:
      role === "STUDENT"
        ? await rows(
            db,
            "SELECT o.id,o.course_id,o.title,p.payment_id FROM checkout_orders o JOIN payments p ON p.order_id=o.id WHERE o.user_id=$1",
            [id],
          )
        : [],
  };
}
export const queue = (
  db,
  category,
  event,
  entity,
  detail = null,
  version = null,
) =>
  db.query(
    "INSERT INTO notice_jobs(category,event,entity,detail,version) VALUES($1,$2,$3,$4,$5)",
    [category, event, entity, detail, version],
  );
