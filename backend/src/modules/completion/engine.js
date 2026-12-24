import { randomBytes } from "node:crypto";
import { transaction } from "../../common/auth.js";
import { one, rows, check, queue } from "../communication/policy.js";
import { render } from "./pdf.js";
export const activities = `SELECT * FROM completion_activities WHERE course_id=$1 AND comm_scope(course_id,subject_id,batch_id,module_id,topic_id) ORDER BY title`;
export const reportSQL = `SELECT o.id,o.user_id,o.course_id,u.full_name name,c.title course,u.status='ACTIVE' AND u.verified_at IS NOT NULL active,e.valid_until>now() current_access,p.refunded>0 refund,b.id batch_id,b.name batch,
 r.version,r.lessons,r.assignments,r.exams,r.passing,r.requirements,aw.earned,aw.snapshot,now() evaluated,
 (SELECT json_agg(json_build_object('id',d.id,'kind',d.kind,'title',d.title,'subject',d.subject_id,'visible',teaching($1,d.course_id,d.subject_id,b.id),
 'done',g.completed_at IS NOT NULL,'submitted',coalesce(w.submitted_at,x.submitted),'maximum',d.maximum,'pass',d.pass,
 'score',CASE WHEN d.kind='Assignment' THEN CASE WHEN v.released_at IS NOT NULL AND h.work_id IS NULL THEN v.marks END ELSE (x.result->>'total')::numeric END,
 'revisionRequested',h.work_id IS NOT NULL) ORDER BY d.title)
 FROM completion_activities d
 LEFT JOIN lecture_progress g ON g.file_id=d.file_id AND g.order_id=o.id
 LEFT JOIN LATERAL (SELECT id,submitted_at FROM assignment_work WHERE assignment_id=d.id AND order_id=o.id AND submitted_at IS NOT NULL ORDER BY version DESC LIMIT 1) w ON true
 LEFT JOIN assignment_requests h ON h.work_id=w.id
 LEFT JOIN LATERAL (SELECT marks,released_at FROM assignment_evaluations WHERE work_id=w.id ORDER BY revision DESC LIMIT 1) v ON true
 LEFT JOIN LATERAL (SELECT submitted,result FROM exam_attempts WHERE exam=d.id AND enrollment=o.id AND submitted IS NOT NULL ORDER BY num DESC LIMIT 1) x ON true
 WHERE d.course_id=c.id AND (d.opens IS NULL OR d.opens<=now()) AND (d.batch_id IS NULL OR d.batch_id=b.id)
 AND comm_scope(d.course_id,d.subject_id,d.batch_id,d.module_id,d.topic_id)) items,
 (SELECT json_agg(json_build_object('status',z.status,'issued',z.issued,'number',z.number,'id',z.id,'token',z.token,'attempts',z.attempts,'name',z.details->>'name','course',z.details->>'course','previous',z.previous,'views',z.views,'lastCheck',z.checked_at,'template',z.template,
 'events',CASE WHEN $2='ADMIN' THEN (SELECT json_agg(json_build_object('action',a.action,'at',a.at,'reason',a.reason,'actor',actor.full_name) ORDER BY a.id DESC) FROM certificate_events a LEFT JOIN users actor ON actor.id=a.actor WHERE a.certificate=z.id) END) ORDER BY z.created_at DESC) FROM certificates z WHERE z.enrollment=o.id) certs
 FROM enrollments e JOIN payments p USING(order_id) JOIN checkout_orders o ON o.id=e.order_id JOIN users u ON u.id=o.user_id JOIN courses c ON c.id=o.course_id
 LEFT JOIN course_awards aw ON aw.enrollment=o.id
 LEFT JOIN batches b ON b.id=o.batch_id AND EXISTS(SELECT 1 FROM student_batch_changes sc WHERE sc.order_id=o.id)
 LEFT JOIN LATERAL (SELECT * FROM completion_criteria WHERE course_id=c.id ORDER BY version DESC LIMIT 1) r ON true
 WHERE ($3::uuid IS NULL OR o.id=$3) AND ($2='ADMIN' OR ($2='STUDENT' AND o.user_id=$1) OR
 ($2='FACULTY' AND EXISTS(SELECT 1 FROM faculty_assignments f WHERE f.faculty_id=$1 AND f.ended_at IS NULL AND f.course_id=c.id AND (f.batch_id IS NULL OR f.batch_id=b.id))))
 ORDER BY aw.earned DESC NULLS LAST,c.title,u.full_name`;
export function evaluate(row, faculty = false) {
  const { snapshot, active, items = [], requirements, ...record } = row;
  const mandatory = requirements?.mandatory || [];
  const activities = (items || []).map((d) => ({
    ...d,
    required: mandatory.includes(d.id),
    met:
      d.kind === "Lesson"
        ? d.done
        : d.score !== null &&
          d.maximum > 0 &&
          d.score >= Number(d.pass) &&
          d.score * 100 >= row.passing * d.maximum,
  }));
  const conditions = [];
  function test(label, met) {
    conditions.push({ label, met: !!met });
  }
  test(
    "Verified enrollment · active account, current access and no refund",
    active && row.current_access && !row.refund,
  );
  test(
    "Nonempty criteria",
    row.version &&
      row.lessons +
        row.assignments +
        row.exams +
        mandatory.length +
        (requirements.progress || 0) >
        0,
  );
  for (const [label, min, kinds] of [
    ["Lessons", row.lessons, ["Lesson"]],
    ["Released assignments", row.assignments, ["Assignment"]],
    ["Released quizzes and exams", row.exams, ["Exam", "Quiz"]],
  ]) {
    const set = activities.filter((d) => kinds.includes(d.kind)),
      n = set.filter((d) => d.met).length;
    test(
      label +
        " · " +
        n +
        " of " +
        set.length +
        " qualify, need " +
        (min ?? "unconfigured"),
      min != null && n >= min,
    );
    if (label === "Lessons" && requirements?.progress)
      test(
        "Minimum completed lectures " + requirements.progress + "%",
        set.length && 100 * n >= requirements.progress * set.length,
      );
  }
  test(
    "Mandatory activities · " + mandatory.length,
    mandatory.every((id) => activities.some((a) => a.id === id && a.met)),
  );
  const eligible = conditions.every((x) => x.met);
  const pending = activities.some(
    (x) => x.submitted && x.score === null && !x.revisionRequested,
  );
  const state = row.earned
    ? "Completed"
    : eligible
      ? "Eligible"
      : pending
        ? "Awaiting evaluation"
        : activities.some((x) => x.submitted || x.done)
          ? "Requirements incomplete"
          : "Not started";
  if (faculty) {
    delete record.user_id;
    delete record.refund;
    record.certs = record.certs?.map(({ status, issued }) => ({
      status,
      issued,
    }));
  }
  return {
    ...record,
    state,
    eligible,
    review: !!row.earned && !eligible,
    conditions,
    items: activities.filter((x) => !faculty || x.visible),
    earnedVersion: snapshot?.version,
    certs: record.certs || [],
  };
}
export const event = (db, id, actor, action, reason) =>
  db.query(
    "INSERT INTO certificate_events(certificate,actor,action,reason) VALUES($1,$2,$3,$4)",
    [id, actor, action, reason],
  );
export const notify = (db, label, id) => queue(db, "CERTIFICATE", label, id);
export async function reserve(
  db,
  id,
  name,
  course,
  earned,
  previous,
  actor,
  reason,
) {
  const number =
    "SKS-CERT-" +
    new Date().getUTCFullYear() +
    "-" +
    randomBytes(10).toString("hex").toUpperCase();
  const c = await one(
    db,
    "INSERT INTO certificates(enrollment,number,template,details,previous,status) VALUES($1,$2,(SELECT max(version) FROM award_templates),$3,$4,'PENDING') RETURNING id",
    [id, number, { name, course, earned }, previous],
  );
  await event(
    db,
    c.id,
    actor,
    previous ? "Correction requested" : "Reserved",
    reason,
  );
}
export async function recalc(db, id) {
  await db.query("SELECT pg_advisory_xact_lock(704203)");
  const r = evaluate(check(await one(db, reportSQL, [null, "ADMIN", id])));
  if (r.eligible && !r.earned) {
    const a = await one(
      db,
      "INSERT INTO course_awards(enrollment,snapshot) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING earned",
      [id, r],
    );
    if (a) {
      await reserve(db, id, r.name, r.course, a.earned);
      await notify(db, "Course completed", id);
      await notify(db, "Certificate eligibility achieved", id);
    }
  }
  return r;
}
async function generate(db) {
  await db.query("SELECT pg_advisory_xact_lock(704203)");
  const c = await one(
    db,
    "SELECT c.*,t.settings,now() issued FROM certificates c JOIN award_templates t ON t.version=c.template WHERE c.status='PENDING' ORDER BY c.created_at LIMIT 1 FOR UPDATE OF c SKIP LOCKED",
  );
  if (!c) return;
  let pdf;
  try {
    const current = await recalc(db, c.enrollment);
    if (!current.eligible) throw Error();
    pdf = await render(c);
  } catch {
    await db.query(
      "UPDATE certificates SET status='FAILED',attempts=attempts+1 WHERE id=$1",
      [c.id],
    );
    await event(db, c.id, null, "Failed · review eligibility and PDF settings");
    return;
  }
  if (c.previous) {
    check(
      await one(
        db,
        "UPDATE certificates SET status='REPLACED' WHERE id=$1 AND status='VALID' RETURNING id",
        [c.previous],
      ),
    );
    await event(db, c.previous, null, "Replaced");
  }
  await db.query(
    "UPDATE certificates SET pdf=$2,status='VALID',issued=$3,attempts=attempts+1 WHERE id=$1",
    [c.id, pdf, c.issued],
  );
  await event(db, c.id, null, "Issued");
  await notify(
    db,
    c.previous
      ? "Corrected certificate ready"
      : "Certificate generated and ready for download",
    c.enrollment,
  );
}
export async function processAwards() {
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const next = await one(
      db,
      "DELETE FROM completion_queue WHERE enrollment=(SELECT enrollment FROM completion_queue ORDER BY due,enrollment LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING enrollment",
    );
    if (next) await recalc(db, next.enrollment);
  });
  await transaction(generate);
}
export async function roster(db, user) {
  return (await rows(db, reportSQL, [user.id, user.role, null])).map((x) =>
    evaluate(x, user.role === "FACULTY"),
  );
}
