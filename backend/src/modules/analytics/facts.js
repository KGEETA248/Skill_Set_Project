import { access } from "../communication/policy.js";
// Each fact has a stable grain. Aggregate child rows before joining another collection.
export const facts = `WITH viewer AS (SELECT $1::uuid id,$2::text role),
seats AS (
 SELECT o.id oid,o.course_id cid,o.user_id uid,o.batch_id seat,
 CASE WHEN EXISTS(SELECT 1 FROM student_batch_changes sc WHERE sc.order_id=o.id) THEN o.batch_id END bid
 FROM checkout_orders o WHERE o.released_at IS NULL),
members AS (
 SELECT x.*,u.full_name student,c.title course,b.name batch,b.starts,b.ends,b.status batch_status,
 p.confirmed_at,e.valid_until,e.valid_until>now() active,aw.earned,
 EXISTS(SELECT 1 FROM comm_members cm WHERE cm.order_id=x.oid) eligible
 FROM seats x JOIN users u ON u.id=x.uid JOIN courses c ON c.id=x.cid LEFT JOIN batches b ON b.id=x.bid
 JOIN payments p ON p.order_id=x.oid JOIN enrollments e ON e.order_id=x.oid LEFT JOIN course_awards aw ON aw.enrollment=x.oid
 CROSS JOIN viewer v WHERE v.role='ADMIN' OR v.id=x.uid OR
 (v.role='FACULTY' AND EXISTS(SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id=v.id AND fa.ended_at IS NULL AND fa.course_id=x.cid AND (fa.batch_id IS NULL OR fa.batch_id=x.bid)))),
content AS (
 SELECT i.id,i.title,i.kind,i.status,i.owner_id,i.created_at,i.batch_id,i.topic_id,i.lecture_id,
 m.id mid,s.id sid,c.id cid,c.title course,s.name subject,u.full_name faculty,b.name batch,f.id file_id,f.duration
 FROM learning_items i JOIN topics t ON t.id=i.topic_id JOIN modules m ON m.id=t.module_id JOIN subjects s ON s.id=m.subject_id JOIN courses c ON c.id=s.course_id JOIN users u ON u.id=i.owner_id
 LEFT JOIN batches b ON b.id=i.batch_id LEFT JOIN learning_files f ON f.item_id=i.id AND f.replaced_at IS NULL
 CROSS JOIN viewer v WHERE v.role='ADMIN' OR (v.role='FACULTY' AND i.owner_id=v.id AND teaching(v.id,c.id,s.id,i.batch_id))),
lessons AS (
 SELECT e.uid,e.student,e.course,e.batch,l.title,l.id lesson,l.subject,l.faculty,g.last_seen,g.completed_at,
 round(100*g.seconds/nullif(l.duration,0),2) viewed_pct
 FROM members e JOIN content l ON l.cid=e.cid AND (l.batch_id IS NULL OR l.batch_id=e.bid)
 LEFT JOIN lecture_progress g ON g.file_id=l.file_id AND g.order_id=e.oid
 WHERE e.eligible AND l.kind='lecture' AND l.status='PUBLISHED' AND l.file_id IS NOT NULL AND comm_scope(e.cid,l.sid,l.batch_id,l.mid,l.topic_id)),
tasks AS (
 SELECT d.*,u.full_name faculty,s.name subject,c.title course FROM
 (SELECT a.id,a.course_id,a.subject_id,a.batch_id,a.faculty_id,a.title,a.status,a.created_at,a.available_at opens,a.due_at ends,a.maximum,'Assignment' kind,a.module_id,a.topic_id FROM assignments a
 UNION ALL SELECT id,course_id,subject_id,batch_id,faculty_id,config->>'title',upper(status),created_at,opens,ends,(config->>'total')::numeric,config->>'kind',module_id,topic_id FROM assessments) d
 JOIN subjects s ON s.id=d.subject_id JOIN courses c ON c.id=d.course_id JOIN users u ON u.id=d.faculty_id CROSS JOIN viewer v
 WHERE d.status IN ('PUBLISHED','CLOSED') AND comm_scope(d.course_id,d.subject_id,d.batch_id,d.module_id,d.topic_id)
 AND (v.role<>'FACULTY' OR (v.id=d.faculty_id AND teaching(v.id,d.course_id,d.subject_id,d.batch_id)))),
audience AS (
 SELECT t.*,e.uid,e.oid,e.student,e.batch,e.bid actual_batch FROM tasks t JOIN members e ON e.cid=t.course_id AND e.eligible AND (t.batch_id IS NULL OR t.batch_id=e.bid)),
work AS (
 SELECT a.*,w.version,w.late,w.submitted_at,coalesce(r.due_at,a.ends) deadline,
 CASE WHEN r.work_id IS NULL AND ev.released_at IS NOT NULL THEN ev.marks END marks,
 CASE WHEN r.work_id IS NULL THEN ev.released_at END released,
 CASE WHEN r.work_id IS NOT NULL THEN 'Resubmission requested' WHEN w.id IS NULL THEN CASE WHEN a.ends<now() OR a.status='CLOSED' THEN 'Missing' ELSE 'Pending' END
 WHEN ev.released_at IS NULL THEN 'Awaiting evaluation' ELSE 'Released' END state
 FROM audience a LEFT JOIN LATERAL (SELECT * FROM assignment_work WHERE assignment_id=a.id AND order_id=a.oid AND submitted_at IS NOT NULL ORDER BY version DESC LIMIT 1) w ON true
 LEFT JOIN assignment_requests r ON r.work_id=w.id
 LEFT JOIN LATERAL (SELECT marks,released_at FROM assignment_evaluations WHERE work_id=w.id ORDER BY revision DESC LIMIT 1) ev ON true
 WHERE a.kind='Assignment' AND a.opens<=now()),
papers AS (
 SELECT a.*,h.started,h.submitted,h.expired,x.result->>'outcome' outcome,(x.result->>'total')::numeric marks,(x.result->>'released')::timestamptz released,
 CASE WHEN x.result IS NOT NULL THEN 'Released' WHEN x.id IS NOT NULL THEN 'Awaiting release' WHEN h.started>0 THEN 'Started'
 WHEN a.status='CLOSED' OR a.ends<now() THEN 'No recorded start' WHEN a.opens>now() THEN 'Upcoming' ELSE 'Available' END state
 FROM audience a LEFT JOIN LATERAL (SELECT count(*) started,count(submitted) submitted,count(*) FILTER(WHERE timeout) expired FROM exam_attempts WHERE enrollment=a.oid AND exam=a.id) h ON true
 LEFT JOIN LATERAL (SELECT id,result FROM exam_attempts WHERE exam=a.id AND enrollment=a.oid AND submitted IS NOT NULL ORDER BY num DESC LIMIT 1) x ON true
 WHERE a.kind IN ('Quiz','Exam')),
issues AS (SELECT t.id,t.kind,t.created_at,t.status,t.first_reply,t.resolved_at,c.title course,s.name subject,b.name batch,r.full_name faculty,k.priority,k.category
 FROM threads t JOIN users u ON u.id=$1 LEFT JOIN courses c ON c.id=t.course_id LEFT JOIN subjects s ON s.id=t.subject_id LEFT JOIN batches b ON b.id=t.batch_id
 LEFT JOIN users r ON r.id=t.responder LEFT JOIN tickets k ON k.thread=t.id
 WHERE t.kind IN ('support','doubts') AND ${access} AND ($2='ADMIN' OR t.owner_id=$1 OR $2='FACULTY' AND t.kind='doubts')),
books AS (SELECT l.id,l.title,l.status,l.created_at,cat.name category,u.full_name faculty,sv.active saved,g.last_read,g.page
 FROM library_books l JOIN library_categories cat ON cat.id=l.category_id JOIN users u ON u.id=l.owner_id
 LEFT JOIN library_files f ON f.book_id=l.id AND f.kind='pdf' AND f.replaced_at IS NULL LEFT JOIN library_saved sv ON sv.book_id=l.id AND sv.student_id=$1
 LEFT JOIN library_progress g ON g.file_id=f.id AND g.student_id=$1 AND NOT g.hidden
 WHERE $2='ADMIN' OR ($2='FACULTY' AND l.owner_id=$1 AND NOT EXISTS(SELECT 1 FROM library_mappings m WHERE m.book_id=l.id AND m.ended_at IS NULL AND NOT teaching($1,m.course_id,m.subject_id,NULL)))
 OR ($2='STUDENT' AND l.status='PUBLISHED' AND cat.active AND f.id IS NOT NULL AND EXISTS(SELECT 1 FROM library_mappings m WHERE m.book_id=l.id AND m.ended_at IS NULL AND studying($1,m.course_id,NULL) AND comm_scope(m.course_id,m.subject_id,NULL)))),
money AS (SELECT o.id,o.user_id,o.created_at,o.title course,u.full_name student,p.confirmed_at,p.payment_id,o.currency,o.coupon,
 CASE WHEN p.order_id IS NULL THEN 'Unverified' ELSE 'Captured' END status,
 CASE WHEN p.order_id IS NOT NULL AND EXISTS(SELECT 1 FROM audit_logs h WHERE h.target_id=o.user_id AND h.event='payment.test_order.'||o.id) THEN 'TEST' ELSE 'UNKNOWN' END mode,
 CASE WHEN p.order_id IS NOT NULL THEN o.amount END gross,p.refunded,o.amount-p.refunded net,CASE WHEN p.order_id IS NOT NULL THEN o.discount+o.saving END discount
 FROM checkout_orders o JOIN users u ON u.id=o.user_id LEFT JOIN payments p ON p.order_id=o.id WHERE $2='ADMIN' OR o.user_id=$1)`;
