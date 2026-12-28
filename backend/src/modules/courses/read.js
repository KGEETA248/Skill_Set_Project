import { Router } from "express";
import { pool } from "../../config/database.js";
import { fail, transaction } from "../../common/auth.js";
import { role } from "../../middleware/access.js";
import { uuid } from "./rules.js";
const pricedCourses = (join) => {
  const current = `${join} LATERAL (SELECT fee,discount,currency FROM fee_configurations WHERE course_id=c.id ORDER BY version DESC LIMIT 1) f ON true
${join} LATERAL (SELECT lessons,assignments,exams,passing FROM completion_criteria WHERE course_id=c.id ORDER BY version DESC LIMIT 1) r ON true`;
  return `SELECT c.*,k.name AS category,f.fee::float8 AS fee,f.discount::float8 AS discount,f.currency,r.lessons,r.assignments,r.exams,r.passing
FROM courses c JOIN course_categories k ON k.id=c.category_id ${current}`;
};
const priced = pricedCourses("JOIN");
const syllabus = `SELECT s.id AS sid,s.course_id,s.name subject,s.code,s.description subject_text,
m.id mid,m.name module,m.description module_text,t.name topic,t.description topic_text
FROM subjects s LEFT JOIN modules m ON m.subject_id=s.id AND NOT m.archived LEFT JOIN topics t ON t.module_id=m.id AND NOT t.archived WHERE NOT s.archived`;
const ordered =
  " ORDER BY s.position,s.name,m.position,m.name,t.position,t.name";
function tree(rows) {
  const subjects = new Map(),
    modules = new Map();
  for (const row of rows) {
    if (!subjects.has(row.sid))
      subjects.set(row.sid, {
        name: row.subject,
        code: row.code,
        description: row.subject_text,
        modules: [],
      });
    if (!row.mid) continue;
    if (!modules.has(row.mid)) {
      const mod = {
        name: row.module,
        description: row.module_text,
        topics: [],
      };
      modules.set(row.mid, mod);
      subjects.get(row.sid).modules.push(mod);
    }
    if (row.topic)
      modules
        .get(row.mid)
        .topics.push({ name: row.topic, description: row.topic_text });
  }
  return [...subjects.values()];
}
export function found(value) {
  if (!value) fail(404, "NOT_FOUND", "Record not found.");
  return value;
}
const send = (res, data) => res.json({ data });
async function rows(sql, values = []) {
  if (!pool) fail(503, "DATABASE_UNAVAILABLE", "Database unavailable.");
  return (await pool.query(sql, values)).rows;
}
export const catalogue = Router();
function snapshot(work) {
  if (!pool) fail(503, "DATABASE_UNAVAILABLE", "Database unavailable.");
  return transaction(async (db) => {
    await db.query(
      "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY",
    );
    return work(async (sql, params = []) => (await db.query(sql, params)).rows);
  });
}
const published = () =>
  snapshot(async (rows) => {
    const items = await rows(
      `${priced} WHERE c.status='PUBLISHED' AND k.status='ACTIVE' ORDER BY c.created_at DESC`,
    );
    const ids = items.map((c) => c.id);
    const content = await rows(
      syllabus + " AND s.course_id=ANY($1::uuid[])" + ordered,
      [ids],
    );
    const staff = await rows(
      `SELECT DISTINCT a.course_id,f.faculty_id id,u.full_name name,f.qualification degree,f.specialization area,f.experience years,f.biography bio FROM faculty_assignments a
 JOIN users u ON u.id=a.faculty_id JOIN faculty_profiles f ON f.user_id=u.id
 WHERE a.ended_at IS NULL AND a.public_profile AND u.status='ACTIVE' AND a.course_id=ANY($1::uuid[]) ORDER BY name`,
      [ids],
    );
    const people = new Map();
    const courses = items.map((c) => {
      const teachers = staff
        .filter((s) => s.course_id === c.id)
        .map((row) => {
          const person = {
            id: row.id,
            name: row.name,
            degree: row.degree,
            area: row.area,
            years: row.years,
            bio: row.bio,
          };
          if (!people.has(row.id))
            people.set(row.id, { ...person, courses: [] });
          people.get(row.id).courses.push({ slug: c.slug, title: c.title });
          return person;
        });
      return {
        slug: c.slug,
        title: c.title,
        summary: c.summary,
        description: c.description,
        category: c.category,
        objectives: c.objectives,
        prerequisites: c.prerequisites,
        eligibility: c.eligibility,
        weeks: c.weeks,
        access_days: c.access_days,
        thumbnail: c.thumbnail,
        featured: c.featured,
        fee: c.fee,
        discount: c.discount,
        currency: c.currency,
        lessons: c.lessons,
        assignments: c.assignments,
        exams: c.exams,
        passing: c.passing,
        teachers,
        subjects: tree(content.filter((x) => x.course_id === c.id)),
      };
    });
    return {
      courses,
      faculty: [...people.values()],
      categories: [...new Set(courses.map((c) => c.category))].sort(),
    };
  });
catalogue.get("/catalogue", async (req, res) => send(res, await published()));
for (const kind of ["categories", "courses", "faculty"])
  catalogue.get("/" + kind, async (req, res) =>
    send(res, (await published())[kind]),
  );
catalogue.get("/courses/:slug", async (req, res) =>
  send(
    res,
    found((await published()).courses.find((c) => c.slug === req.params.slug)),
  ),
);
catalogue.get("/faculty/:id", async (req, res) =>
  send(
    res,
    found((await published()).faculty.find((p) => p.id === req.params.id)),
  ),
);
export const academic = Router();
academic.use("/faculty", role("FACULTY"));
for (const kind of ["scope", "courses", "subjects", "batches"]) {
  academic.get("/faculty/" + kind, async (req, res) => {
    const scope = await snapshot(async (rows) => {
      const assignments = await rows(
        `SELECT a.course_id,c.title,a.subject_id,b.name batch,b.starts::text starts,b.ends::text ends,b.status
 FROM faculty_assignments a JOIN courses c ON c.id=a.course_id LEFT JOIN batches b ON b.id=a.batch_id
 WHERE a.faculty_id=$1 AND a.ended_at IS NULL AND c.status<>'ARCHIVED' ORDER BY c.title`,
        [req.user.id],
      );
      const content = await rows(
        syllabus +
          ` AND EXISTS(SELECT 1 FROM faculty_assignments a WHERE a.course_id=s.course_id AND a.faculty_id=$1 AND a.ended_at IS NULL AND (a.subject_id IS NULL OR a.subject_id=s.id))` +
          ordered,
        [req.user.id],
      );
      return assignments.map((a) => ({
        title: a.title,
        batch: a.batch,
        starts: a.starts,
        ends: a.ends,
        status: a.status,
        subjects: tree(
          content.filter(
            (x) =>
              x.course_id === a.course_id &&
              (!a.subject_id || a.subject_id === x.sid),
          ),
        ),
      }));
    });
    send(
      res,
      kind === "batches"
        ? scope.filter((a) => a.batch)
        : kind === "subjects"
          ? scope.flatMap((a) => a.subjects)
          : scope,
    );
  });
}
academic.use("/admin", role("ADMIN"));
academic.get("/admin/summary", async (req, res) =>
  send(
    res,
    (
      await rows(`SELECT
 (SELECT count(*) FROM users WHERE role='STUDENT') "Registered students",
 (SELECT count(*) FROM users WHERE role='STUDENT' AND status='ACTIVE') "Active students",
 (SELECT count(*) FROM users WHERE role='FACULTY') "Total faculty",
 (SELECT count(*) FROM users WHERE role='FACULTY' AND status='ACTIVE') "Active faculty",
 (SELECT count(*) FROM courses) "Total courses",
 (SELECT count(*) FROM courses WHERE status='PUBLISHED') "Published courses",
 (SELECT count(*) FROM courses WHERE status='DRAFT') "Draft courses",
 (SELECT count(*) FROM subjects) "Total subjects",
 (SELECT count(*) FROM batches) "Total batches"`)
    )[0],
  ),
);
const lists = {
  categories: "SELECT * FROM course_categories ORDER BY name",
  courses: pricedCourses("LEFT JOIN") + " ORDER BY c.title",
  subjects: "SELECT * FROM subjects ORDER BY position,name",
  modules: "SELECT * FROM modules ORDER BY position,name",
  topics: "SELECT * FROM topics ORDER BY position,name",
  batches: `SELECT b.id,b.name,b.description,b.course_id,b.capacity,b.status,b.starts::text starts,b.ends::text ends,
 b.status IN ('ACTIVE','UPCOMING') AND b.ends>=current_date AS eligible,
 count(ch.order_id)::int allocated,(count(o.id)-count(ch.order_id))::int reserved,(b.capacity-count(o.id))::int available
 FROM batches b LEFT JOIN checkout_orders o ON o.batch_id=b.id AND o.released_at IS NULL
 LEFT JOIN student_batch_changes ch ON ch.order_id=o.id AND ch.revision=1
 GROUP BY b.id ORDER BY b.starts DESC`,
  studentsBySeat: `SELECT o.id,o.batch_id,o.course_id,o.user_id,s.student_id,u.full_name,e.valid_until,
 coalesce(ch.revision,0) revision, ch.changed_at,
 (u.status='ACTIVE' AND u.verified_at IS NOT NULL AND e.valid_until>now() AND p.refunded=0) eligible
 FROM checkout_orders o JOIN payments p ON p.order_id=o.id JOIN enrollments e ON e.order_id=o.id
 JOIN student_profiles s ON s.user_id=o.user_id JOIN users u ON u.id=o.user_id
 LEFT JOIN LATERAL (SELECT revision,changed_at FROM student_batch_changes WHERE order_id=o.id ORDER BY revision DESC LIMIT 1) ch ON true
 WHERE ch.revision IS NOT NULL OR (u.status='ACTIVE' AND u.verified_at IS NOT NULL AND e.valid_until>now() AND p.refunded=0)
 ORDER BY u.full_name`,
  allocations: "SELECT * FROM faculty_assignments WHERE ended_at IS NULL",
  teachers:
    "SELECT id,full_name name,status FROM users WHERE role='FACULTY' ORDER BY full_name",
};
academic.get("/admin/academics", async (req, res) =>
  send(
    res,
    Object.fromEntries(
      await Promise.all(
        Object.entries(lists).map(async ([key, sql]) => [key, await rows(sql)]),
      ),
    ),
  ),
);
for (const key of ["categories", "courses", "subjects", "batches"])
  academic.get("/admin/" + key, async (req, res) =>
    send(res, await rows(lists[key])),
  );
for (const key of ["courses", "batches"])
  academic.get("/admin/" + key + "/:id", async (req, res) =>
    send(
      res,
      found(
        (
          await rows("SELECT * FROM (" + lists[key] + ") q WHERE id=$1", [
            uuid(req.params.id),
          ])
        )[0],
      ),
    ),
  );
academic.get("/admin/courses/:id/subjects", async (req, res) =>
  send(
    res,
    await rows("SELECT * FROM subjects WHERE course_id=$1 ORDER BY position", [
      uuid(req.params.id),
    ]),
  ),
);
for (const kind of ["students", "faculty"]) {
  academic.get("/admin/" + kind + "/:id", async (req, res) => {
    const id = uuid(req.params.id);
    const person = found(
      (
        await rows(
          `SELECT u.id,u.full_name "fullName",u.email,u.status,u.created_at,u.verified_at,u.last_login_at,coalesce(s.student_id,f.faculty_id) "accountId",coalesce(s.phone,f.phone) phone,f.qualification,f.experience,f.specialization,f.biography FROM users u LEFT JOIN faculty_profiles f ON f.user_id=u.id LEFT JOIN student_profiles s ON s.user_id=u.id WHERE u.id=$1 AND u.role=$2`,
          [id, kind === "faculty" ? "FACULTY" : "STUDENT"],
        )
      )[0],
    );
    person.activity = await rows(
      "SELECT event,created_at FROM audit_logs WHERE target_id=$1 ORDER BY created_at DESC LIMIT 20",
      [id],
    );
    send(res, person);
  });
}
