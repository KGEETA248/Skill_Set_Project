import { newsStats } from "../communication/announcements.js";
const all = "AFS",
  staff = "AF",
  admin = "A",
  personal = "AS";
const count = (condition) => "count(*) FILTER(WHERE " + condition + ")";
const rate = (n, d = "count(*)") =>
  "round(100.0*(" + n + ")/nullif(" + d + ",0),2)";
const owners = "count(distinct _user) unique_students";
const total = "coalesce(sum(";
const cash = ["gross", "refunded", "net", "discount"];
const amount = (key) =>
  "(" + key + "::numeric/100)::numeric(22,2)::text " + key + "_inr";
const finance =
  cash
    .map(
      (k) =>
        total +
        k +
        "_inr::numeric) FILTER(WHERE mode='TEST'),0)::text simulated_" +
        k +
        "_inr",
    )
    .join(",") +
  ",'0.00' production_inr,count(*) FILTER(WHERE mode='UNKNOWN') unclassified";
const timing = "round(avg(first_reply_minutes),2) average_first_reply_minutes";
const response =
  "round(extract(epoch FROM first_reply-created_at)/60,2) first_reply_minutes";
const catalog = {};
function add(name, roles, period, sql, summary = "", bar = "") {
  catalog[name] = { roles, period, sql, summary, bar };
}
add(
  "Students",
  admin,
  "Registration",
  `SELECT id _id,created_at at,full_name student,status,verified_at FROM users WHERE role='STUDENT'`,
  "count(verified_at) verified," + count("status='ACTIVE'") + " active",
);
add(
  "Enrollments",
  all,
  "Payment confirmation",
  `SELECT oid _id,uid _user,confirmed_at at,student,course,coalesce(batch,'Pending allocation') batch,batch_status,starts,ends,CASE WHEN active THEN 'Active' ELSE 'Expired' END status,valid_until,earned FROM members`,
  owners +
    ",count(earned) completed," +
    count("status='Active'") +
    " active," +
    count("batch='Pending allocation'") +
    " pending_allocation," +
    rate("count(earned)") +
    " completion_pct",
);
add(
  "Payments",
  personal,
  "Capture or unverified order creation",
  `SELECT id _id,coalesce(confirmed_at,created_at) at,course,student,status,mode,currency,payment_id transaction_reference,CASE WHEN payment_id IS NULL THEN 'Unverified order' WHEN mode='UNKNOWN' THEN 'Review mode' WHEN refunded>0 THEN 'Refund review' ELSE 'Verified locally' END reconciliation,CASE WHEN refunded>0 THEN 'Refunded amount' ELSE 'No refund recorded' END refund_state,nullif(coupon,'') coupon,${cash.map(amount)} FROM money`,
  finance +
    ",count(transaction_reference) verified," +
    count("refunded_inr::numeric>0") +
    " with_refunds," +
    count("coupon<>'' AND status='Captured'") +
    " coupon_uses",
);
for (const group of ["course", "student"]) {
  add(
    "Payments by " + group,
    admin,
    "Current",
    `SELECT min(id::text) _id,now() at,${group},mode,currency,count(*) transactions,${cash.map((k) => "(" + total + k + "),0)/100)::numeric(22,2)::text " + k + "_inr")} FROM money WHERE confirmed_at IS NOT NULL GROUP BY ${group},${group === "student" ? "user_id" : "course"},mode,currency`,
    finance,
    "transactions",
  );
}
add(
  "Courses",
  admin,
  "Current",
  `SELECT c.id _id,now() at,c.title course,c.status,
 (SELECT string_agg(DISTINCT u.full_name,', ') FROM faculty_assignments f JOIN users u ON u.id=f.faculty_id WHERE f.course_id=c.id AND f.ended_at IS NULL) faculty,
 (SELECT count(*) FROM batches b WHERE b.course_id=c.id) batches,
 (SELECT count(*) FROM content WHERE cid=c.id AND kind='lecture' AND status='PUBLISHED') lectures,
 (SELECT count(*) FROM content WHERE cid=c.id AND kind='material' AND status='PUBLISHED') materials,
 (SELECT count(*) FROM assignments WHERE course_id=c.id) assignments,
 (SELECT count(*) FROM assessments WHERE course_id=c.id) assessments,
 (SELECT count(*) FROM work WHERE course_id=c.id AND state='Awaiting evaluation') pending_grades,
 (SELECT round(avg(marks),2) FROM papers WHERE course_id=c.id) average_released_marks,
 (SELECT count(distinct uid) FROM lessons WHERE last_seen IS NOT NULL AND lesson IN (SELECT id FROM content WHERE cid=c.id)) active_viewers,
 count(e.oid) enrollments,count(e.oid) FILTER(WHERE e.active) active,count(e.earned) completed,${rate("count(e.earned)", "count(e.oid)")} completion_pct,
 (SELECT count(*) FROM certificates z JOIN seats o ON o.oid=z.enrollment WHERE o.cid=c.id AND z.issued IS NOT NULL) issued_test_pdfs
 FROM courses c LEFT JOIN members e ON e.cid=c.id GROUP BY c.id`,
  "",
  "enrollments",
);
add(
  "Batches",
  admin,
  "Current",
  `SELECT b.id _id,now() at,c.title course,b.name batch,b.starts,b.ends,b.status,b.capacity,
 (SELECT string_agg(DISTINCT u.full_name,', ') FROM faculty_assignments f JOIN users u ON u.id=f.faculty_id WHERE f.course_id=b.course_id AND (f.batch_id IS NULL OR f.batch_id=b.id) AND f.ended_at IS NULL) faculty,
 count(x.bid) allocated,count(x.oid)-count(x.bid) reserved,b.capacity-count(x.oid) available,
 count(e.oid)-count(x.bid) paid_pending,${rate("count(x.bid)", "b.capacity")} occupancy_pct,${rate("count(x.oid)", "b.capacity")} utilization_pct,
 count(e.earned) FILTER(WHERE x.bid IS NOT NULL) completed,${rate("count(e.earned) FILTER(WHERE x.bid IS NOT NULL)", "count(x.bid)")} completion_pct
 FROM batches b JOIN courses c ON c.id=b.course_id LEFT JOIN seats x ON x.seat=b.id LEFT JOIN members e ON e.oid=x.oid GROUP BY b.id,c.title`,
  "",
  "occupancy_pct",
);
add(
  "Faculty",
  admin,
  "Current",
  `SELECT u.id _id,now() at,u.full_name faculty,u.status,
 count(distinct f.course_id) courses,count(distinct f.subject_id) explicit_subjects,count(distinct f.batch_id) explicit_batches,
 (SELECT count(*) FROM content WHERE owner_id=u.id AND status='PUBLISHED' AND kind='lecture') lectures,
 (SELECT count(*) FROM content WHERE owner_id=u.id AND status='PUBLISHED' AND kind='material') materials,
 (SELECT count(*) FROM library_books WHERE owner_id=u.id) books,
 (SELECT count(*) FROM assignments WHERE faculty_id=u.id) assignments,
 (SELECT count(*) FROM work WHERE faculty_id=u.id AND state='Awaiting evaluation') pending_evaluations,
 (SELECT count(distinct work_id) FROM assignment_evaluations WHERE evaluator_id=u.id) evaluated,
 (SELECT count(*) FROM assessments WHERE faculty_id=u.id) assessments,
 (SELECT count(distinct attempt) FROM exam_events WHERE actor=u.id AND action='Evaluation completed') assessed,
 (SELECT count(*) FROM threads WHERE kind='doubts' AND responder=u.id) first_answers,
 (SELECT count(*) FROM threads t WHERE kind='doubts' AND t.status IN ('OPEN','REOPENED','AWAITING_RESPONSE') AND teaching(u.id,t.course_id,t.subject_id,t.batch_id)) unanswered,
 (SELECT count(*) FROM members e WHERE e.earned IS NOT NULL AND EXISTS(SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id=u.id AND fa.ended_at IS NULL AND fa.course_id=e.cid AND (fa.batch_id IS NULL OR fa.batch_id=e.bid))) completed
 FROM users u LEFT JOIN faculty_assignments f ON f.faculty_id=u.id AND f.ended_at IS NULL WHERE u.role='FACULTY' GROUP BY u.id`,
);
add(
  "Content",
  staff,
  "Creation",
  `SELECT l.id _id,l.created_at at,l.kind,l.title,l.course,l.subject,l.batch,l.faculty,l.status,
 CASE WHEN l.kind='lecture' THEN count(distinct g.order_id) END viewers,count(g.completed_at) completions
 FROM content l LEFT JOIN lecture_progress g ON g.file_id=l.file_id GROUP BY l.id,l.created_at,l.kind,l.title,l.course,l.subject,l.batch,l.faculty,l.status`,
  count("kind='lecture'") +
    " lectures," +
    count("kind='material'") +
    " materials",
  "viewers",
);
add(
  "Learning",
  all,
  "Latest access",
  `SELECT oid_key _id,uid _user,last_seen at,student,course,subject,batch,faculty,title,viewed_pct,completed_at,CASE WHEN completed_at IS NOT NULL THEN 'Complete' WHEN last_seen IS NULL THEN 'Not started' ELSE 'In progress' END status FROM (SELECT *,concat(uid,lesson) oid_key FROM lessons) t`,
  owners +
    ",count(completed_at) completed," +
    rate("count(completed_at)") +
    " completion_pct",
  "viewed_pct",
);
add(
  "Books",
  staff,
  "Creation",
  `SELECT b.id _id,b.created_at at,b.title,b.faculty,b.category,b.status,
 (SELECT string_agg(DISTINCT c.title,', ') FROM library_mappings m JOIN courses c ON c.id=m.course_id WHERE m.book_id=b.id AND m.ended_at IS NULL) course,
 count(*) FILTER(WHERE l.action='view') views,count(distinct l.actor_id) FILTER(WHERE l.action='view' AND u.role='STUDENT') student_readers,count(*) FILTER(WHERE l.action='download') downloads
 FROM books b LEFT JOIN library_events l ON l.book_id=b.id LEFT JOIN users u ON u.id=l.actor_id GROUP BY b.id,b.created_at,b.title,b.faculty,b.category,b.status`,
  "",
  "views",
);
add(
  "Library activity",
  admin,
  "Access event",
  `SELECT l.id _id,l.created_at at,b.title,b.category,l.action status,CASE WHEN l.action='view' AND u.role='STUDENT' THEN u.id END _user FROM library_events l JOIN books b ON b.id=l.book_id JOIN users u ON u.id=l.actor_id WHERE l.action IN ('view','download')`,
  "count(distinct _user) student_readers",
);
add(
  "Reading",
  "S",
  "Last read",
  "SELECT id _id,last_read at,title,category,page,CASE WHEN saved THEN 'Saved' ELSE 'Recent' END status FROM books WHERE saved OR last_read IS NOT NULL",
);
add(
  "Assignments",
  all,
  "Available from",
  `SELECT concat(id,oid) _id,uid _user,opens at,course,subject,batch,faculty,title,student,state status,deadline,submitted_at,version,late,marks,maximum,released,round(100*marks/nullif(maximum,0),2) score_pct FROM work`,
  owners +
    ",count(submitted_at) submitted," +
    rate("count(submitted_at)") +
    " submission_pct," +
    count("late") +
    " late," +
    count("version>1") +
    " revised," +
    count("status='Missing'") +
    " missing," +
    count("status='Awaiting evaluation'") +
    " awaiting," +
    count("status='Released'") +
    " released,round(avg(marks),2) average_released_marks",
  "score_pct",
);
add(
  "Assessments",
  all,
  "Opening",
  `SELECT concat(id,oid) _id,uid _user,opens at,course,subject,batch,faculty,student,title,kind,state status,started,submitted,expired timed_out,released,marks,maximum,round(100*marks/nullif(maximum,0),2) score_pct,outcome FROM papers`,
  owners +
    ",sum(started) starts,sum(submitted) submissions,sum(timed_out) timed_out,count(released) released," +
    rate(count("started>0")) +
    " participation_pct," +
    ["Pass", "Fail"]
      .map(
        (x) =>
          rate(
            count("outcome='" + x + "'"),
            count("outcome IN ('Pass','Fail')"),
          ) +
          " " +
          x.toLowerCase() +
          "_pct",
      )
      .join(",") +
    ",round(avg(score_pct),2) average_pct,round(avg(marks),2) average_marks",
  "score_pct",
);
add(
  "Attempts",
  all,
  "Started",
  `SELECT x.id _id,x.started at,a.course,a.subject,a.batch,a.student,a.title,a.faculty,x.num attempt,x.submitted,x.timeout,CASE WHEN x.result IS NOT NULL THEN 'Released' WHEN x.submitted IS NULL THEN 'Started' ELSE 'Awaiting release' END status,x.result->>'outcome' outcome,(x.result->>'percent')::numeric score_pct FROM audience a JOIN exam_attempts x ON x.exam=a.id AND x.enrollment=a.oid WHERE a.kind<>'Assignment'`,
);
for (const kind of ["doubts", "support"])
  add(
    kind === "doubts" ? "Doubts" : "Support",
    all,
    "Opened",
    `SELECT id _id,created_at at,status,course,${kind === "doubts" ? "subject,batch,faculty" : "category,priority"},${response},round(extract(epoch FROM resolved_at-created_at)/60,2) resolution_minutes FROM issues WHERE kind='${kind}'`,
    timing +
      ",round(avg(resolution_minutes),2) average_resolution_minutes," +
      count("status NOT IN ('CLOSED','RESOLVED')") +
      " outstanding",
  );
add(
  "Messages",
  admin,
  "Day sent",
  `SELECT date_trunc('day',p.at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' at,min(p.id) _id,count(*) messages,count(distinct t.id) conversations FROM posts p JOIN threads t ON t.id=p.thread WHERE t.kind='chat' GROUP BY 1`,
  "sum(messages) messages",
  "messages",
);
add(
  "Notifications",
  admin,
  "Created",
  `SELECT n.id _id,n.created_at at,j.category,n.delivery status,n.app,n.seen IS NOT NULL is_read,n.attempts,greatest(n.attempts-1,0) retries FROM notices n JOIN notice_jobs j ON j.id=n.job`,
  count("app AND is_read") +
    " read," +
    count("app AND NOT is_read") +
    " unread,sum(retries) retries," +
    count("status='SENT'") +
    " smtp_accepted",
);
add(
  "Announcements",
  admin,
  "Publication or schedule",
  `SELECT a.id _id,a.publish_at at,a.title,a.audience,a.status,c.title course,b.name batch,${newsStats} FROM announcements a LEFT JOIN courses c ON c.id=a.course_id LEFT JOIN batches b ON b.id=a.batch_id`,
);
add(
  "Reminders",
  admin,
  "Due",
  `SELECT id _id,due at,category,event,attempts,CASE WHEN processed IS NOT NULL THEN 'Processed' WHEN failure IS NOT NULL THEN 'Error' ELSE 'Scheduled' END status FROM notice_jobs WHERE event LIKE '%reminder'`,
);
add(
  "Completion",
  all,
  "Confirmation",
  `SELECT oid _id,uid _user,confirmed_at at,course,batch,student,earned,CASE WHEN earned IS NULL THEN 'Not earned' ELSE 'Completed' END status FROM members`,
  owners +
    ",count(earned) completed," +
    rate("count(earned)") +
    " completion_pct",
);
add(
  "Certificates",
  all,
  "Generation request",
  `SELECT z.id _id,e.uid _user,z.enrollment _award,z.created_at at,e.course,e.batch,e.student,z.status,z.issued,z.previous IS NOT NULL reissue,'DEVELOPMENT — TEST CERTIFICATE' environment FROM certificates z JOIN members e ON e.oid=z.enrollment`,
  "count(issued) issued,count(distinct _award) FILTER(WHERE issued IS NOT NULL) unique_awards," +
    count("reissue AND issued IS NOT NULL") +
    " reissued",
);
for (const dimension of ["course", "subject", "batch"]) {
  const key =
    dimension === "course"
      ? "course_id,course"
      : dimension === "subject"
        ? "course_id,course,subject_id,subject"
        : "course_id,course,actual_batch,batch";
  const names = dimension === "course" ? "course" : "course," + dimension;
  const label =
    dimension === "batch"
      ? "coalesce(batch,'Pending allocation') batch"
      : dimension;
  const cols = dimension === "course" ? names : "course," + label;
  add(
    "Assignments by " + dimension,
    all,
    "Current",
    `SELECT min(concat(oid,id)) _id,now() at,${cols},count(*) eligible_pairs,count(distinct uid) students,count(submitted_at) submitted,
 count(*) FILTER(WHERE state='Missing') missing,count(*) FILTER(WHERE state='Awaiting evaluation') awaiting,
 count(marks) released,round(avg(marks),2) average_marks,${rate("count(submitted_at)")} submission_pct FROM work GROUP BY ${key}`,
    "",
    "submission_pct",
  );
  add(
    "Assessments by " + dimension,
    all,
    "Current",
    `SELECT min(concat(oid,id)) _id,now() at,${cols},count(*) eligible_pairs,count(distinct uid) students,
 count(*) FILTER(WHERE started>0) participants,count(released) published,count(*) FILTER(WHERE outcome='Pass') passed,count(*) FILTER(WHERE outcome='Fail') failed,
 ${rate(count("started>0"))} participation_pct,${rate(count("outcome='Pass'"), count("outcome IN ('Pass','Fail')"))} pass_pct,round(avg(100*marks/nullif(maximum,0)),2) average_pct FROM papers GROUP BY ${key}`,
    "",
    "participation_pct",
  );
}
add(
  "Material access",
  staff,
  "Recorded since Phase 13",
  `SELECT a.id _id,a.recorded_at at,c.course,c.subject,c.title,c.faculty,CASE WHEN a.downloaded THEN 'Download' ELSE 'Preview' END kind,a.order_id _user FROM material_access a JOIN content c ON c.id=a.item_id`,
  owners,
);
add(
  "Failed attempts",
  admin,
  "Recorded since Phase 13",
  `SELECT f.payment_id _id,f.recorded_at at,o.title course,f.payment_id transaction_reference,'TEST' mode FROM failed_attempts f JOIN checkout_orders o ON o.id=f.order_id`,
);
add(
  "Reconciliation",
  admin,
  "Recorded since Phase 13",
  `SELECT l.id _id,l.recorded_at at,o.title course,l.source,l.previous,l.current_state status,l.outcome,l.mode,l.provider_id,l.payment_id FROM reconciliation_log l JOIN checkout_orders o ON o.id=l.order_id`,
);
export { catalog };
