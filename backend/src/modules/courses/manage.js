import { pool } from "../../config/database.js";
import { publicationReadiness, publishable } from "./readiness.js";
import { Router } from "express";
import { audit, transaction, fail } from "../../common/auth.js";
import { lockActor, role, limit } from "../../middleware/access.js";
import { schemas, check, parse, uuid } from "./rules.js";
import { found } from "./read.js";
import { requestLink } from "../auth/accounts.js";
export const manage = Router();
manage.use(role("ADMIN"));
async function one(db, sql, params) {
  return found((await db.query(sql, params)).rows[0]);
}
async function exists(db, sql, params) {
  return !!(await db.query(sql, params)).rowCount;
}
// Table names are constants and columns come exclusively from strict schemas.
async function save(db, table, data, id) {
  const keys = Object.keys(data);
  const params = Object.values(data);
  const sql = id
    ? "UPDATE " +
      table +
      " SET " +
      keys.map((k, i) => k + "=$" + (i + 1)).join(",") +
      ",updated_at=now() WHERE id=$" +
      params.push(id)
    : "INSERT INTO " +
      table +
      "(" +
      keys.join(",") +
      ") VALUES(" +
      keys.map((_, i) => "$" + (i + 1)).join(",") +
      ")";
  return (await one(db, sql + " RETURNING id", params)).id;
}
function action(event, work) {
  return async (req, res) => {
    const id = req.params.id ? uuid(req.params.id) : undefined;
    try {
      const result = await transaction(async (db) => {
        await lockActor(db, req);
        // Serialize infrequent catalogue writes so publication and archival checks stay consistent.
        await db.query("SELECT pg_advisory_xact_lock(704203)");
        const key = await work(db, id, req.body, req);
        await audit(db, event + "." + key, null, req.user.id);
        return key;
      });
      res
        .status(!id && req.method === "POST" ? 201 : 200)
        .json({ data: { id: result, message: "Changes saved." } });
    } catch (e) {
      if (e.code === "23505")
        fail(
          409,
          "DUPLICATE",
          "That name, slug, code or assignment is already in use.",
        );
      if (["23503", "23514", "22003", "22P02"].includes(e.code))
        fail(400, "RELATION", "Check the selected records and field values.");
      throw e;
    }
  };
}
async function editable(db, id) {
  const c = await one(db, "SELECT * FROM courses WHERE id=$1", [id]);
  check(c.status !== "ARCHIVED", "Archived courses cannot change.");
  return c;
}
manage.get("/courses/:id/readiness", async (req, res) => {
  res.json({ data: await publicationReadiness(pool, uuid(req.params.id)) });
});
async function category(db, id, body) {
  const input = parse(schemas.categories, body);
  if (id) {
    const row = await one(
      db,
      "SELECT status FROM course_categories WHERE id=$1",
      [id],
    );
    check(row.status !== "ARCHIVED", "This category is archived.");
    if (input.status !== "ACTIVE")
      check(
        !(await exists(
          db,
          "SELECT 1 FROM courses WHERE category_id=$1 AND (status='PUBLISHED' OR ($2='ARCHIVED' AND status<>'ARCHIVED'))",
          [id, input.status],
        )),
        "Unpublish courses before deactivation and archive all linked courses before archiving.",
      );
  } else check(input.status !== "ARCHIVED", "Choose active or inactive.");
  return save(db, "course_categories", input, id);
}
async function revision(db, table, course_id, fields) {
  const previous = (
    await db.query(
      "SELECT * FROM " +
        table +
        " WHERE course_id=$1 ORDER BY version DESC LIMIT 1",
      [course_id],
    )
  ).rows[0];
  if (
    !previous ||
    Object.keys(fields).some((k) => String(fields[k]) !== String(previous[k]))
  )
    await save(db, table, {
      course_id,
      version: (previous?.version || 0) + 1,
      ...(table === "completion_criteria" && previous
        ? { requirements: previous.requirements }
        : {}),
      ...fields,
    });
}
async function course(db, id, body) {
  const {
    fee,
    discount,
    currency,
    lessons,
    assignments,
    exams,
    passing,
    ...fields
  } = parse(schemas.courses, body);
  if (id) await editable(db, id);
  check(
    await exists(
      db,
      "SELECT 1 FROM course_categories WHERE id=$1 AND status='ACTIVE'",
      [fields.category_id],
    ),
    "Choose an active category.",
  );
  const key = await save(db, "courses", fields, id);
  await revision(db, "fee_configurations", key, { fee, discount, currency });
  await revision(db, "completion_criteria", key, {
    lessons,
    assignments,
    exams,
    passing,
  });
  return key;
}
for (const [verb, status] of Object.entries({
  publish: "PUBLISHED",
  unpublish: "UNPUBLISHED",
  archive: "ARCHIVED",
})) {
  manage.post(
    "/courses/:id/" + verb,
    action("course." + verb, async (db, id) => {
      const c = await editable(db, id);
      check(
        (c.status === "PUBLISHED") === (verb === "unpublish"),
        "Unpublish a live course before archival. Check the current status.",
      );
      if (verb === "publish") await publishable(db, id);
      if (verb === "archive") {
        check(
          !(await exists(
            db,
            "SELECT 1 FROM batches WHERE course_id=$1 AND status IN ('ACTIVE','UPCOMING')",
            [id],
          )),
          "Close active and upcoming batches first.",
        );
        await db.query(
          "UPDATE faculty_assignments SET ended_at=now(),updated_at=now() WHERE course_id=$1 AND ended_at IS NULL",
          [id],
        );
      }
      return save(db, "courses", { status }, id);
    }),
  );
}
async function batch(db, id, body) {
  const fields = parse(schemas.batches, body);
  await editable(db, fields.course_id);
  const transitions = {
    UPCOMING: ["UPCOMING", "ACTIVE", "CANCELLED"],
    ACTIVE: ["ACTIVE", "COMPLETED", "CANCELLED"],
  };
  if (!id)
    check(fields.status === "UPCOMING", "New batches begin as upcoming.");
  else {
    const current = await one(
      db,
      "SELECT course_id,status FROM batches WHERE id=$1",
      [id],
    );
    check(
      fields.course_id === current.course_id &&
        transitions[current.status]?.includes(fields.status),
      "Invalid batch status or course change.",
    );
    const seats = await one(
      db,
      "SELECT count(*)::int AS total,count(*) FILTER(WHERE p.order_id IS NULL)::int AS unpaid FROM checkout_orders o LEFT JOIN payments p ON p.order_id=o.id WHERE batch_id=$1 AND o.released_at IS NULL",
      [id],
    );
    check(
      fields.capacity >= seats.total &&
        !(seats.total && fields.status === "CANCELLED") &&
        !(seats.unpaid && fields.status === "COMPLETED"),
      "Resolve reserved seats before reducing capacity or closing this batch.",
    );
    if (["COMPLETED", "CANCELLED"].includes(fields.status))
      await db.query(
        "UPDATE faculty_assignments SET ended_at=now(),updated_at=now() WHERE batch_id=$1 AND ended_at IS NULL",
        [id],
      );
  }
  return save(db, "batches", fields, id);
}
for (const [key, work] of Object.entries({
  categories: category,
  courses: course,
  batches: batch,
})) {
  manage.post("/" + key, action(key + ".create", work));
  manage.patch("/" + key + "/:id", action(key + ".edit", work));
}
const levels = [
  ["subjects", "courses", "course_id"],
  ["modules", "subjects", "subject_id"],
  ["topics", "modules", "module_id"],
];
async function ancestors(db, table, id) {
  if (table === "courses") return editable(db, id);
  const [, parent, field] = levels.find(([name]) => name === table);
  const row = await one(
    db,
    "SELECT * FROM " + table + " WHERE id=$1 AND NOT archived",
    [id],
  );
  return ancestors(db, parent, row[field]);
}
for (const [table, parent, field] of levels) {
  manage.post(
    "/" + parent + "/:id/" + table,
    action(table + ".create", async (db, id, body) => {
      await ancestors(db, parent, id);
      return save(db, table, { ...parse(schemas[table], body), [field]: id });
    }),
  );
  manage.patch(
    "/" + table + "/:id",
    action(table + ".edit", async (db, id, body) => {
      await ancestors(db, table, id);
      return save(db, table, parse(schemas[table], body), id);
    }),
  );
  manage.post(
    "/" + table + "/:id/archive",
    action(table + ".archive", async (db, id) => {
      const c = await ancestors(db, table, id);
      await save(db, table, { archived: true }, id);
      if (table === "subjects")
        await db.query(
          "UPDATE faculty_assignments SET ended_at=now(),updated_at=now() WHERE subject_id=$1 AND ended_at IS NULL",
          [id],
        );
      if (c.status === "PUBLISHED") await publishable(db, c.id, true);
      return id;
    }),
  );
}
manage.patch(
  "/faculty/:id",
  action("faculty.professional", async (db, id, body) => {
    const v = parse(schemas.faculty, body);
    await one(
      db,
      "UPDATE faculty_profiles SET qualification=$2,experience=$3,specialization=$4,biography=$5,updated_at=now() WHERE user_id=$1 RETURNING user_id",
      [id, v.qualification, v.experience, v.specialization, v.biography],
    );
    return id;
  }),
);
manage.post("/faculty/:id/reset", limit(10), async (req, res) => {
  const id = uuid(req.params.id);
  const person = await transaction(async (db) => {
    await lockActor(db, req);
    const user = await one(
      db,
      "SELECT email FROM users WHERE id=$1 AND role='FACULTY' AND status='ACTIVE'",
      [id],
    );
    await audit(db, "faculty.reset.request", id, req.user.id);
    return user;
  });
  req.body = { email: person.email };
  return requestLink(true)(req, res);
});
async function allocate(db, id, body, req) {
  let faculty_id = id;
  if (req.method === "PATCH") {
    const prev = await close(db, id);
    faculty_id = prev.faculty_id;
  }
  const fields = parse(schemas.allocation, body);
  const { course_id, subject_id, batch_id } = fields;
  await editable(db, course_id);
  check(
    await exists(
      db,
      "SELECT 1 FROM users WHERE id=$1 AND role='FACULTY' AND status='ACTIVE' AND verified_at IS NOT NULL FOR UPDATE",
      [faculty_id],
    ),
    "Choose active verified faculty.",
  );
  if (subject_id)
    check(
      await exists(
        db,
        "SELECT 1 FROM subjects WHERE id=$1 AND course_id=$2 AND NOT archived",
        [subject_id, course_id],
      ),
      "Choose a live subject of this course.",
    );
  if (batch_id)
    check(
      await exists(
        db,
        "SELECT 1 FROM batches WHERE id=$1 AND course_id=$2 AND status IN ('ACTIVE','UPCOMING')",
        [batch_id, course_id],
      ),
      "Choose an open batch of this course.",
    );
  return save(db, "faculty_assignments", { faculty_id, ...fields });
}
function close(db, id) {
  return one(
    db,
    "UPDATE faculty_assignments SET ended_at=now(),updated_at=now() WHERE id=$1 AND ended_at IS NULL RETURNING faculty_id",
    [id],
  );
}
manage.post("/faculty/:id/assignments", action("faculty.assign", allocate));
manage.patch("/allocations/:id", action("faculty.reassign", allocate));
manage.post(
  "/allocations/:id/remove",
  action("faculty.remove", async (db, id) => {
    await close(db, id);
    return id;
  }),
);
