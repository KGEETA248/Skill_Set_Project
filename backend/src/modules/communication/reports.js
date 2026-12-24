import { z } from "zod";
import { parse, paging, rows } from "./policy.js";
import { newsStats } from "./announcements.js";
const metrics = `count(*) total,count(*) FILTER(WHERE t.status IN ('OPEN','REOPENED','AWAITING_RESPONSE')) unanswered,
 count(*) FILTER(WHERE t.status IN ('RESOLVED','CLOSED')) resolved,
 round(avg(extract(epoch FROM (t.first_reply-t.created_at))/60),1) response_minutes,
 round(avg(extract(epoch FROM (t.resolved_at-t.created_at))/60),1) resolution_minutes`;
const range =
  " BETWEEN coalesce($1::date,'-infinity'::date) AND coalesce($2::date,'infinity'::date)";
const period = (field) => "(" + field + " AT TIME ZONE 'UTC')::date" + range;
const breakdown = (name, id, join) =>
  `SELECT ${name} label,${metrics} FROM threads t ${join} WHERE t.kind='doubts' AND ${period("t.created_at")} GROUP BY ${id},${name}`;
const sources = {
  Activity: `SELECT t.kind,count(distinct t.id) conversations,count(p.id) messages FROM threads t JOIN posts p ON p.thread=t.id AND NOT p.internal WHERE ${period("p.at")} GROUP BY t.kind`,
  Courses: breakdown("c.title", "c.id", "JOIN courses c ON c.id=t.course_id"),
  Subjects: breakdown("s.name", "s.id", "JOIN subjects s ON s.id=t.subject_id"),
  Batches: breakdown(
    "coalesce(b.name,'Course scope')",
    "b.id",
    "LEFT JOIN batches b ON b.id=t.batch_id",
  ),
  Faculty: breakdown(
    "coalesce(f.full_name,'No response')",
    "f.id",
    "LEFT JOIN users f ON f.id=t.responder",
  ),
  Support: `SELECT k.category,k.priority,t.status,${metrics},count(*) FILTER(WHERE k.due_at<now() AND t.status NOT IN ('CLOSED','RESOLVED')) overdue FROM threads t JOIN tickets k ON k.thread=t.id WHERE ${period("t.created_at")} GROUP BY k.category,k.priority,t.status`,
  Queue: `SELECT k.reference,k.category,k.priority,t.status,a.full_name assignee,k.due_at,k.due_at<now() overdue FROM threads t JOIN tickets k ON k.thread=t.id LEFT JOIN users a ON a.id=k.admin_id WHERE t.status NOT IN ('CLOSED','RESOLVED') AND ${period("t.created_at")}`,
  Delivery: `SELECT j.category,j.event,n.delivery,n.diagnostic,count(*) total,count(n.seen) seen,count(*) FILTER(WHERE n.app) inbox FROM notices n JOIN notice_jobs j ON j.id=n.job WHERE ${period("n.created_at")} GROUP BY j.category,j.event,n.delivery,n.diagnostic`,
  Failures: `SELECT n.id,j.category,n.delivery,n.diagnostic,n.attempts,n.retry_at FROM notices n JOIN notice_jobs j ON j.id=n.job WHERE n.diagnostic IS NOT NULL AND ${period("n.created_at")}`,
  Jobs: `SELECT category,event,processed IS NOT NULL processed,attempts,failure,count(*) total FROM notice_jobs WHERE ${period("created_at")} GROUP BY category,event,processed IS NOT NULL,attempts,failure`,
  Readership: `SELECT a.title,a.status,a.publish_at,${newsStats} FROM announcements a WHERE ${period("a.created_at")}`,
  Reports: `SELECT r.post,r.reporter,t.kind,CASE WHEN t.kind='doubts' THEN t.id END discussion,r.reason,r.at,r.reviewed FROM post_reports r JOIN posts p ON p.id=r.post JOIN threads t ON t.id=p.thread WHERE ${period("r.at")}`,
};
export async function reports(db, user, req) {
  const names = Object.keys(sources);
  const v = parse(
    paging.extend({
      type: z.enum(names).default("Activity"),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
    }),
    req.query,
  );
  const items = await rows(
    db,
    `SELECT * FROM (${sources[v.type]}) report WHERE $3='' OR row_to_json(report)::text ILIKE '%'||$3||'%' ORDER BY row_to_json(report)::text LIMIT 26 OFFSET $4`,
    [v.from, v.to, v.q, v.page * 25],
  );
  return { names, items: items.slice(0, 25), more: items.length > 25 };
}
