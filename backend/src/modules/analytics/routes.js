import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { audit } from "../../common/auth.js";
import { limit } from "../../middleware/access.js";
import { parse, one, check } from "../communication/policy.js";
import { unreadSQL } from "../communication/threads.js";
import { facts } from "./facts.js";
import { catalog } from "./catalog.js";
const facets = [
  "course",
  "subject",
  "batch",
  "faculty",
  "status",
  "mode",
  "kind",
  "category",
  "outcome",
  "priority",
  "refund_state",
  "reconciliation",
  "coupon",
];
const presets = {
  Today: "today",
  "Last 7 days": "today-6",
  "Last 30 days": "today-29",
  "Current month": "date_trunc('month',today)::date",
  "Previous month": "(date_trunc('month',today)-interval '1 month')::date",
  "Current year": "date_trunc('year',today)::date",
};
const term = z.string().trim().max(220);
const schema = z.strictObject({
  report: term,
  period: z.enum(["All", "Custom", ...Object.keys(presets)]).default("All"),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  search: term.default(""),
  sort: z
    .string()
    .max(48)
    .regex(/^[a-z_]+$/)
    .default("at"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  ...Object.fromEntries(facets.map((k) => [k, term.optional()])),
});
export function statement(def, v, download = false) {
  const range = v.period !== "All";
  if (v.period === "Custom")
    check(
      v.from &&
        v.to &&
        v.from <= v.to &&
        Date.parse(v.to) - Date.parse(v.from) <= 365 * 86400000,
      "Select an ordered UTC range of at most 366 days.",
      400,
    );
  check(
    !range || def.period !== "Current",
    "This report represents current state.",
    400,
  );
  const start = v.period === "Custom" ? "$3::date" : presets[v.period];
  const end =
    v.period === "Custom"
      ? "$4::date+1"
      : v.period === "Previous month"
        ? "date_trunc('month',today)::date"
        : "today+1";
  const order =
    v.sort === "at"
      ? "at"
      : "CASE WHEN jsonb_typeof(data->$7::text)='number' OR $7::text IN ('gross_inr','refunded_inr','net_inr','discount_inr') THEN (data->>$7::text)::numeric END " +
        v.direction +
        " NULLS LAST,data->>$7::text";
  return `${facts}, raw AS (${def.sql}),clock AS (SELECT (now() AT TIME ZONE 'UTC')::date today),
 source AS (SELECT r.*,to_jsonb(r)-ARRAY['_id','_user','_award'] data FROM raw r),
 filtered AS (SELECT r.* FROM source r CROSS JOIN clock WHERE ($3::text IS NULL OR true) AND ($4::text IS NULL OR true) AND $7::text IS NOT NULL
 ${range ? "AND at>=(" + start + ")::timestamp AT TIME ZONE 'UTC' AND at<(" + end + ")::timestamp AT TIME ZONE 'UTC'" : ""}
 AND data @> $5::jsonb AND ($6='' OR EXISTS(SELECT 1 FROM jsonb_each_text(data) x WHERE strpos(lower(x.value),lower($6))>0))),
 page AS (SELECT data FROM filtered ORDER BY ${order} ${v.direction} NULLS LAST,_id LIMIT ${download ? 1001 : 20} OFFSET $8)
 SELECT now() refreshed,(SELECT json_agg(data) FROM page) items,
 (SELECT row_to_json(t) FROM (SELECT count(*) matching ${def.summary ? ", " + def.summary : ""} FROM filtered) t) metrics,
 (SELECT jsonb_object_agg(key,choices) FROM (SELECT key,jsonb_agg(value ORDER BY value) choices FROM (SELECT DISTINCT key,value FROM source CROSS JOIN LATERAL jsonb_each_text(data) kv WHERE key=ANY($9::text[]) AND value IS NOT NULL ORDER BY key,value LIMIT 2000) x GROUP BY key) f) filters,
 (SELECT json_object_agg(label,n) FROM (SELECT status_value label,count(*) n FROM (SELECT data->>'status' status_value FROM filtered) t WHERE status_value IS NOT NULL GROUP BY status_value) d) distribution,
 (SELECT json_agg(t ORDER BY day) FROM (SELECT (at AT TIME ZONE 'UTC')::date AS day,count(*) n FROM filtered WHERE at IS NOT NULL GROUP BY 1 ORDER BY 1 DESC LIMIT 60) t) trend`;
}
export const summaries = {
  A: `(SELECT count(*) FROM users WHERE role='STUDENT') registered_students,
 (SELECT count(verified_at) FROM users WHERE role='STUDENT') verified_students,
 (SELECT count(*) FROM users WHERE role='STUDENT' AND status='ACTIVE') active_students,
 (SELECT count(*) FROM users WHERE role='FACULTY') faculty,
 (SELECT count(*) FROM users WHERE role='FACULTY' AND status='ACTIVE') active_faculty,
 (SELECT count(*) FROM courses) courses,(SELECT count(*) FROM courses WHERE status='PUBLISHED') published_courses,(SELECT count(*) FROM courses WHERE status='DRAFT') draft_courses,
 (SELECT count(*) FROM subjects) subjects,(SELECT count(*) FROM batches) batches,
 (SELECT count(*) FROM batches WHERE status='UPCOMING') upcoming_batches,(SELECT count(*) FROM batches WHERE status='ACTIVE') active_batches,(SELECT count(*) FROM batches WHERE status='COMPLETED') completed_batches,
 (SELECT count(*) FROM library_categories) book_categories,(SELECT count(*) FROM books WHERE status='PUBLISHED') published_books,
 (SELECT count(*) FROM content WHERE kind='lecture' AND status='DRAFT') draft_lectures,
 (SELECT count(*) FROM assignments WHERE status='PUBLISHED') published_assignments,
 (SELECT count(*) FROM assessments WHERE config->>'kind'='Quiz') quizzes,(SELECT count(*) FROM assessments WHERE config->>'kind'='Exam') examinations,
 (SELECT count(*) FROM certificates WHERE issued IS NOT NULL) test_pdfs_issued`,
  F: `(SELECT count(distinct course_id) FROM faculty_assignments WHERE faculty_id=$1 AND ended_at IS NULL) assigned_courses,
 (SELECT count(*) FROM subjects s WHERE NOT archived AND EXISTS(SELECT 1 FROM faculty_assignments f WHERE f.faculty_id=$1 AND f.ended_at IS NULL AND f.course_id=s.course_id AND (f.subject_id IS NULL OR f.subject_id=s.id))) assigned_subjects,
 (SELECT count(*) FROM batches b WHERE EXISTS(SELECT 1 FROM faculty_assignments f WHERE f.faculty_id=$1 AND f.ended_at IS NULL AND f.course_id=b.course_id AND (f.batch_id IS NULL OR f.batch_id=b.id))) assigned_batches,
 (SELECT count(*) FROM books) book_contributions,
 (SELECT count(*) FROM tasks WHERE kind='Assignment' AND status='PUBLISHED') published_assignments,
 (SELECT count(submitted_at) FROM work) submissions,
 (SELECT count(*) FROM papers WHERE state='Awaiting release') awaiting_exam_release,
 (SELECT count(*) FROM tasks WHERE kind<>'Assignment' AND status='PUBLISHED' AND opens>now()) upcoming_papers,
 (SELECT count(*) FROM exam_attempts x JOIN tasks t ON t.id=x.exam WHERE x.submitted IS NOT NULL AND x.result IS NULL AND NOT coalesce((x.grade->>'complete')::boolean,false)) pending_exam_grading`,
  S: `(SELECT count(*) FROM lessons WHERE completed_at IS NOT NULL) completed_lectures,
 (SELECT count(*) FROM lessons) available_lectures,
 (SELECT count(*) FROM books WHERE saved) saved_books,
 (SELECT count(*) FROM work WHERE state IN ('Pending','Missing','Resubmission requested')) outstanding_assignments,
 (SELECT count(*) FROM papers WHERE state='Upcoming') upcoming_papers,
 (SELECT count(*) FROM papers WHERE state='Awaiting release') awaiting_exam_release,
 (SELECT count(distinct z.enrollment) FROM certificates z JOIN members m ON m.oid=z.enrollment WHERE z.status='VALID') valid_test_certificates`,
};
export function overview(role) {
  const student = role === "S";
  return `${facts} SELECT now() refreshed,json_build_object('metrics',(SELECT row_to_json(x) FROM (SELECT ${summaries[role]},
 (SELECT count(*) FROM members) enrollments,(SELECT count(*) FROM members WHERE active) active_enrollments,
 (SELECT count(distinct uid) FROM members WHERE eligible) eligible_students,
 (SELECT count(earned) FROM members) completed_courses,
 (SELECT count(*) FROM issues WHERE kind='support' AND status='OPEN') open_tickets,
 (SELECT count(*) FROM issues WHERE kind='doubts' AND status NOT IN ('RESOLVED','CLOSED')) unresolved_doubts,
 (SELECT count(*) FROM issues WHERE kind='doubts' AND status IN ('OPEN','REOPENED','AWAITING_RESPONSE')) unanswered_doubts,
 (SELECT count(*) FROM work WHERE state='Awaiting evaluation') pending_assignment_grades,
 ${student ? "" : "(SELECT count(*) FROM content WHERE kind='lecture' AND status='PUBLISHED') published_lectures,(SELECT count(*) FROM content WHERE kind='material' AND status='PUBLISHED') study_materials,"}
 (${unreadSQL}) unread_messages,
 (SELECT count(*) FROM notices WHERE recipient=$1 AND app AND archived IS NULL AND seen IS NULL) unread_notifications) x),
 'notifications',(SELECT json_agg(x) FROM (SELECT j.event label,n.link,n.created_at at FROM notices n JOIN notice_jobs j ON n.job=j.id WHERE n.recipient=$1 AND n.app AND n.archived IS NULL ORDER BY n.id DESC LIMIT 4) x)
 ${student ? studentLists : ""}) overview`;
}
const studentLists = `,
'Continue learning',(SELECT json_agg(x) FROM (SELECT l.title label,l.last_seen at,'/student/learning/'||e.oid link FROM lessons l JOIN content c ON c.id=l.lesson JOIN members e ON e.cid=c.cid WHERE l.last_seen IS NOT NULL ORDER BY l.last_seen DESC LIMIT 4) x),
'Continue reading',(SELECT json_agg(x) FROM (SELECT title label,last_read at,'/student/library/'||id||'/read' link FROM books WHERE last_read IS NOT NULL ORDER BY last_read DESC LIMIT 4) x),
'Upcoming batches',(SELECT json_agg(x) FROM (SELECT batch label,starts at,'/student/courses' link FROM members WHERE batch_status='UPCOMING' AND active ORDER BY starts LIMIT 4) x),
'Deadlines',(SELECT json_agg(x) FROM (SELECT title label,deadline at,'/student/assignments/'||id link FROM work WHERE state IN ('Pending','Resubmission requested') AND deadline>now() ORDER BY deadline LIMIT 5) x),
'Upcoming assessments',(SELECT json_agg(x) FROM (SELECT title label,opens at,'/student/assessments/'||id link FROM papers WHERE state='Upcoming' ORDER BY opens LIMIT 4) x),
'Released marks',(SELECT json_agg(x) FROM (SELECT title||' · '||marks||' / '||maximum label,released at,'/student/assignments/'||id link FROM work WHERE marks IS NOT NULL UNION ALL SELECT title||' · '||marks||' / '||maximum,released,'/student/assessments/'||id FROM papers WHERE marks IS NOT NULL ORDER BY 2 DESC LIMIT 6) x),
'Support',(SELECT json_agg(x) FROM (SELECT status label,created_at at,'/student/support/'||id link FROM issues WHERE kind='support' ORDER BY created_at DESC LIMIT 3) x)`;
export const analytics = Router();
const csvField = (value) => {
  const s = String(value ?? "").replace(/[\r\n\t]/g, " ");
  return (
    '"' +
    (/^[\s\p{Cc}]*[=+@-]/u.test(s) ? "'" : "") +
    s.replaceAll('"', '""') +
    '"'
  );
};
analytics.use((req, res, next) => {
  check(env.NODE_ENV === "development");
  next();
});
analytics.get("/", async (req, res) => {
  const { id, role } = req.user,
    key = role[0];
  const reports = Object.keys(catalog).filter((k) =>
    catalog[k].roles.includes(key),
  );
  const current = await one(pool, overview(key), [id, role]);
  res.json({
    data: {
      ...current,
      reports,
      reminders:
        key === "A"
          ? [
              env.ASSIGNMENT_REMINDER_MINUTES,
              env.EXAM_REMINDER_MINUTES,
              env.ACCESS_REMINDER_MINUTES,
              env.RESUBMISSION_REMINDER_MINUTES,
            ].map((x) => x.length > 0)
          : undefined,
    },
  });
});
async function report(req, res) {
  const { id, role } = req.user;
  const download = req.path === "/export";
  const v = parse(schema, req.query);
  const def = check(Object.hasOwn(catalog, v.report) && catalog[v.report]);
  check(def.roles.includes(role[0]), "Report unavailable.", 403);
  const filter = Object.fromEntries(
    facets.filter((k) => v[k]).map((k) => [k, v[k]]),
  );
  const data = await one(pool, statement(def, v, download), [
    id,
    role,
    v.from,
    v.to,
    filter,
    v.search,
    v.sort,
    download ? 0 : (v.page - 1) * 20,
    facets,
  ]);
  data.items ??= [];
  if (download || role === "ADMIN")
    await audit(
      pool,
      "analytics." + (download ? "export." : "view.") + v.report,
      id,
      id,
    );
  if (!download)
    return res.json({ data: { ...data, period: def.period, bar: def.bar } });
  check(
    data.items.length <= 1000,
    "Narrow the report to 1,000 rows or fewer.",
    413,
  );
  const headings = Object.keys(data.items[0] || {});
  const lines = [
    headings,
    ...data.items.map((row) => headings.map((k) => row[k])),
  ];
  res
    .attachment("skill-set-" + v.report.replaceAll(" ", "-") + ".csv")
    .type("text/csv")
    .send(lines.map((line) => line.map(csvField).join(",")).join("\r\n"));
}
analytics.get("/rows", report);
analytics.get("/export", limit(15), report);
