import { pool } from "../../config/database.js";
import { fail } from "../../common/auth.js";
import { limits } from "../learning/storage.js";

export function need(ok, message = "Book unavailable.", status = 404) {
  if (!ok) fail(status, "LIBRARY", message);
  return ok;
}
// One row per permitted course/subject option, including a null subject for course-wide contributions.
// Library titles are course-wide, so batch-only teaching assignments cannot grant publishing scope.
const options = `SELECT c.id course_id,c.title course,s.id subject_id,s.name subject
 FROM courses c CROSS JOIN LATERAL (
 SELECT id,name FROM subjects WHERE course_id=c.id AND NOT archived UNION ALL SELECT NULL,NULL
 ) s WHERE c.status<>'ARCHIVED' AND (
 $2='ADMIN' OR ($2='FACULTY' AND EXISTS(SELECT 1 FROM faculty_assignments a
 WHERE a.faculty_id=$1 AND a.course_id=c.id AND a.ended_at IS NULL AND a.batch_id IS NULL
 AND (a.subject_id IS NULL OR a.subject_id=s.id)))
 OR ($2='STUDENT' AND EXISTS(SELECT 1 FROM checkout_orders o JOIN payments p ON p.order_id=o.id
 JOIN enrollments e ON e.order_id=o.id WHERE o.user_id=$1 AND o.course_id=c.id AND e.valid_until>now())))`;
export async function choices(db, user) {
  return (
    await db.query(options + " ORDER BY course,subject NULLS FIRST", [
      user.id,
      user.role,
    ])
  ).rows;
}
export const token = (m) => m.course_id + ":" + (m.subject_id || "");
export async function validateLinks(db, user, links) {
  const allowed = new Set((await choices(db, user)).map(token));
  need(
    links.length &&
      new Set(links.map(token)).size === links.length &&
      links.every((m) => allowed.has(token(m))),
    "Select distinct authorized course and subject combinations.",
    403,
  );
}
// Filter links before aggregation so a shared title never leaks other course mappings.
const visible = `WITH options AS (${options}), links AS (
 SELECT m.book_id,m.course_id,m.subject_id,c.title course,s.name subject,op.course_id IS NOT NULL permitted
 FROM library_mappings m JOIN courses c ON c.id=m.course_id LEFT JOIN subjects s ON s.id=m.subject_id
 LEFT JOIN options op ON op.course_id=m.course_id AND op.subject_id IS NOT DISTINCT FROM m.subject_id
 WHERE m.ended_at IS NULL AND ($3::uuid IS NULL OR m.book_id=$3)),
 books AS (
 SELECT b.*,cat.name category,cat.active,u.full_name contributor,u.role contributor_role,
 f.id file_id,f.filename,f.mime,f.bytes,f.pages,f.uploaded_at,up.full_name uploaded_by,
 img.id cover_id,img.filename cover_name,img.mime cover_mime,
 coalesce(sv.active,false) saved,g.page,g.last_read,
 (SELECT json_agg(json_build_object('course_id',l.course_id,'course',l.course,'subject_id',l.subject_id,'subject',l.subject) ORDER BY l.course,l.subject)
 FROM links l WHERE l.book_id=b.id AND ($2<>'STUDENT' OR l.permitted)) mappings
 FROM library_books b JOIN library_categories cat ON cat.id=b.category_id JOIN users u ON u.id=b.owner_id
 LEFT JOIN library_files f ON f.book_id=b.id AND f.kind='pdf' AND f.replaced_at IS NULL
 LEFT JOIN users up ON up.id=f.uploader_id
 LEFT JOIN library_files img ON img.book_id=b.id AND img.kind='cover' AND img.replaced_at IS NULL
 LEFT JOIN library_saved sv ON sv.book_id=b.id AND sv.student_id=$1
 LEFT JOIN library_progress g ON g.file_id=f.id AND g.student_id=$1 AND NOT g.hidden
 WHERE ($3::uuid IS NULL OR b.id=$3) AND (
 $2='ADMIN' OR ($2='FACULTY' AND b.owner_id=$1 AND NOT EXISTS(SELECT 1 FROM links l WHERE l.book_id=b.id AND NOT l.permitted))
 OR ($2='STUDENT' AND cat.active AND b.status='PUBLISHED' AND f.id IS NOT NULL
 AND EXISTS(SELECT 1 FROM links l WHERE l.book_id=b.id AND l.permitted))))`;
const counts = `(SELECT count(*)::int FROM library_events v WHERE v.book_id=b.id AND action='view') views,
 (SELECT count(*)::int FROM library_events v WHERE v.book_id=b.id AND action='download') downloads`;
function project(b, user) {
  if (user.role === "STUDENT") {
    for (const field of [
      "owner_id",
      "rights",
      "contributor",
      "contributor_role",
      "uploaded_by",
      "revision",
      "history",
    ])
      delete b[field];
  }
  return b;
}
export async function book(db, user, id) {
  const result = await db.query(
    visible +
      ` SELECT b.*,
 ARRAY(SELECT page FROM library_bookmarks WHERE student_id=$1 AND file_id=b.file_id AND active ORDER BY page) bookmarks,
 CASE WHEN $2<>'STUDENT' THEN (SELECT json_agg(json_build_object('action',v.action,'actor',u.full_name,'at',v.created_at,'revision',v.revision) ORDER BY v.id DESC)
 FROM library_events v JOIN users u ON u.id=v.actor_id WHERE v.book_id=b.id AND v.action NOT IN ('view','download')) END history
 FROM books b`,
    [user.id, user.role, id],
  );
  return project(need(result.rows[0]), user);
}
export async function catalogue(user, v) {
  const orders = {
    title: "lower(title)",
    author: "lower(author)",
    recent: "created_at DESC",
    reading: "last_read DESC NULLS LAST",
    popular: "views DESC",
  };
  const order = orders[v.sort];
  const params = [
    user.id,
    user.role,
    null,
    v.q,
    v.course,
    v.subject,
    v.category,
    v.language,
    v.year,
    v.status,
    v.section,
    v.page,
  ];
  const data = await pool.query(
    visible +
      `, filtered AS (
 SELECT b.*,${counts} FROM books b
 WHERE strpos(lower(concat_ws(' ',title,author,description,isbn)),lower($4))>0
 AND (($5::uuid IS NULL AND $6::uuid IS NULL) OR EXISTS(SELECT 1 FROM links l WHERE l.book_id=b.id AND ($2<>'STUDENT' OR l.permitted)
 AND ($5::uuid IS NULL OR l.course_id=$5) AND ($6::uuid IS NULL OR l.subject_id=$6)))
 AND ($7::uuid IS NULL OR category_id=$7) AND ($8::text IS NULL OR language=$8)
 AND ($9::int IS NULL OR year=$9) AND ($10::text IS NULL OR status=$10)
 AND CASE $11::text WHEN 'saved' THEN saved WHEN 'reading' THEN last_read IS NOT NULL
 WHEN 'faculty' THEN contributor_role='FACULTY' ELSE true END),
 results AS (SELECT * FROM filtered ORDER BY ${order},id LIMIT 12 OFFSET (($12::int-1)*12))
 SELECT (SELECT count(*)::int FROM filtered) total, (SELECT json_agg(results) FROM results) items,
 ARRAY(SELECT DISTINCT language FROM books ORDER BY language) languages,
 ARRAY(SELECT DISTINCT year FROM books WHERE year IS NOT NULL ORDER BY year DESC) years`,
    params,
  );
  const row = data.rows[0];
  row.items = (row.items || []).map((b) => {
    if (user.role === "STUDENT") {
      delete b.views;
      delete b.downloads;
    }
    return project(b, user);
  });
  return row;
}
export async function dashboard(user) {
  const student = user.role === "STUDENT",
    args = [user.id, user.role, null];
  const categories = (
    await pool.query(
      visible +
        ` SELECT c.id,c.name,c.description,c.active,
 (SELECT count(*)::int FROM books WHERE category_id=c.id) total
 FROM library_categories c WHERE $2='ADMIN' OR (c.active AND ($2='FACULTY' OR EXISTS(SELECT 1 FROM books WHERE category_id=c.id))) ORDER BY c.name`,
      args,
    )
  ).rows;
  const paths = await choices(pool, user);
  const rows = (
    await pool.query(
      visible +
        ` SELECT b.id,b.title,b.created_at,b.last_read,b.page,b.pages,b.saved,b.status,b.mappings,
 ${student ? "b.author" : "b.contributor,b.contributor_role,b.owner_id," + counts} FROM books b ORDER BY b.created_at DESC`,
      args,
    )
  ).rows;
  const recent = rows.slice(0, 4);
  const summary = {
    categories,
    paths,
    recent,
    total: rows.length,
    limit: limits.material,
  };
  if (student) {
    summary.reading = rows
      .filter((b) => b.last_read)
      .sort((a, b) => b.last_read - a.last_read)
      .slice(0, 4);
    summary.saved = rows.filter((b) => b.saved).length;
  } else {
    summary.popular = rows
      .filter((b) => b.views)
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);
    summary.activity = (
      await pool.query(
        visible +
          ` SELECT b.title,v.action,v.created_at FROM library_events v JOIN books b ON b.id=v.book_id
 WHERE v.action NOT IN ('view','download') ORDER BY v.id DESC LIMIT 8`,
        args,
      )
    ).rows;
    summary.contributors = [
      ...new Map(
        rows
          .filter((b) => b.contributor_role === "FACULTY")
          .map((b) => [
            b.owner_id,
            {
              name: b.contributor,
              count: rows.filter((x) => x.owner_id === b.owner_id).length,
            },
          ]),
      ).values(),
    ];
    for (const status of ["PUBLISHED", "DRAFT", "ARCHIVED"])
      summary[status] = rows.filter((b) => b.status === status).length;
    for (const field of ["views", "downloads"])
      summary[field] = rows.reduce((n, b) => n + b[field], 0);
  }
  for (const p of paths)
    p.count = rows.filter((b) =>
      b.mappings?.some(
        (m) =>
          p.course_id === m.course_id &&
          (!p.subject_id || m.subject_id === p.subject_id),
      ),
    ).length;
  return summary;
}
