import { access, active, audience, published } from "./policy.js";
// Each select returns an eligible account, a server-owned path and priority.
// Reuse the same statement immediately before optional email delivery.
export function recipients({ category: k, event }) {
  let from = "",
    where,
    link = "'/profile'",
    level = "'NORMAL'";
  switch (k) {
    case "CERTIFICATE":
      from = "JOIN checkout_orders o ON o.id=j.entity AND o.user_id=u.id";
      where = "u.role='STUDENT'";
      link = "'/certificates'";
      break;
    case "ACCOUNT":
      if (event === "Faculty account created") {
        where =
          "u.role='ADMIN' AND EXISTS(SELECT 1 FROM audit_logs l WHERE l.actor_id=u.id AND l.target_id=j.entity AND l.event='faculty.created')";
        link = "'/faculty'";
      } else where = "u.id=j.entity";
      break;
    case "PAYMENT":
    case "BATCH":
    case "ENROLLMENT":
      from =
        "JOIN checkout_orders o ON o.id=j.entity AND o.user_id=u.id JOIN enrollments e ON e.order_id=o.id";
      where =
        k !== "BATCH"
          ? "true"
          : "(j.version IS NULL OR j.version=(SELECT max(revision) FROM student_batch_changes WHERE order_id=o.id))";
      if (k !== "PAYMENT") where += " AND e.valid_until>now()";
      if (event === "Course access expiry reminder")
        where +=
          " AND extract(epoch FROM e.valid_until)::text=split_part(j.dedupe,'/',-2)";
      link = k === "PAYMENT" ? "'/payments'" : "'/courses'";
      break;
    case "LEARNING":
      from = `JOIN learning_items i ON i.id=j.entity JOIN topics t ON t.id=i.topic_id JOIN modules m ON m.id=t.module_id JOIN subjects s ON s.id=m.subject_id JOIN comm_members e ON e.user_id=u.id AND e.course_id=s.course_id`;
      where = `i.status='PUBLISHED' AND i.revision=j.version AND (i.batch_id IS NULL OR i.batch_id=e.batch_id)
 AND comm_scope(e.course_id,s.id,i.batch_id,m.id,t.id,i.lecture_id)
 AND EXISTS(SELECT 1 FROM learning_files WHERE item_id=i.id AND replaced_at IS NULL)`;
      link = "'/learning/'||e.order_id";
      break;
    case "LIBRARY":
      from =
        "JOIN library_books b ON b.id=j.entity JOIN library_categories c ON c.id=b.category_id";
      where = `b.status='PUBLISHED' AND c.active AND EXISTS(SELECT 1 FROM library_files WHERE book_id=b.id AND kind='pdf' AND replaced_at IS NULL)
 AND EXISTS(SELECT 1 FROM library_mappings m WHERE m.book_id=b.id AND m.ended_at IS NULL AND studying(u.id,m.course_id,NULL) AND comm_scope(m.course_id,m.subject_id,NULL))`;
      link = "'/library'";
      break;
    case "ASSIGNMENT":
    case "EXAMINATION": {
      const exam = k === "EXAMINATION";
      const staff = [
        "Assignment submitted",
        "Revised submission received",
        "Submitted",
        "Timed out",
        "Evaluation completed",
        "Auto-evaluated",
      ].includes(event);
      const open =
        [
          "Assessment published",
          "Assignment published",
          "Retake authorized",
          "Resubmission requested",
        ].includes(event) || event.endsWith("reminder");
      from =
        "JOIN " +
        (exam ? "assessments" : "assignments") +
        " a ON a.id=j.entity ";
      where =
        "comm_scope(a.course_id,a.subject_id,a.batch_id,a.module_id,a.topic_id) AND upper(a.status) " +
        (open ? "='PUBLISHED'" : "IN ('PUBLISHED','CLOSED')");
      if (staff)
        where +=
          " AND a.faculty_id=u.id AND teaching(u.id,a.course_id,a.subject_id,a.batch_id)";
      else {
        from +=
          "JOIN comm_members e ON e.user_id=u.id AND e.course_id=a.course_id ";
        where += " AND (a.batch_id IS NULL OR a.batch_id=e.batch_id)";
        if (exam) {
          if (open) where += " AND a.ends>now()";
          if (event === "Retake authorized")
            where += " AND e.order_id=j.detail";
          if (event === "Result published")
            where +=
              " AND EXISTS(SELECT 1 FROM exam_attempts x WHERE x.id=j.detail AND x.exam=a.id AND x.enrollment=e.order_id AND x.result IS NOT NULL)";
          if (event === "Assessment published")
            where += " AND a.revision=j.version";
          if (event === "Assessment reminder")
            where += " AND a.opens>now() AND a.revision=j.version";
        } else {
          where += " AND a.available_at<=now()";
          if (event === "Assignment published")
            where +=
              " AND NOT EXISTS(SELECT 1 FROM notice_jobs newer WHERE newer.entity=j.entity AND newer.event=j.event AND newer.id>j.id)";
          if (event === "Assignment reminder")
            where +=
              " AND a.due_at>now() AND a.revision=j.version AND NOT EXISTS(SELECT 1 FROM assignment_work w WHERE w.assignment_id=a.id AND w.order_id=e.order_id AND w.submitted_at IS NOT NULL)";
          if (
            [
              "Resubmission requested",
              "Resubmission reminder",
              "Evaluation released",
            ].includes(event)
          ) {
            from +=
              "JOIN assignment_work w ON w.assignment_id=a.id AND w.order_id=e.order_id AND w.id=j.detail ";
            if (event !== "Evaluation released")
              where += ` AND EXISTS(SELECT 1 FROM assignment_requests WHERE work_id=w.id AND due_at>now() AND (j.event='Resubmission requested' OR extract(epoch FROM due_at)::text=split_part(j.dedupe,'/',-2))) AND NOT EXISTS(SELECT 1 FROM assignment_work x WHERE x.assignment_id=a.id AND x.order_id=e.order_id AND x.version>w.version AND x.submitted_at IS NOT NULL)`;
          }
        }
      }
      link = (exam ? "'/assessments/'" : "'/assignments/'") + "||a.id";
      break;
    }
    case "CHAT":
    case "DOUBT":
    case "SUPPORT":
      from =
        "JOIN threads t ON t.id=j.entity LEFT JOIN tickets k ON k.thread=t.id";
      where =
        `u.id<>j.detail AND ${access} AND ` +
        (k === "CHAT"
          ? "t.kind='chat'"
          : k === "SUPPORT"
            ? "t.kind='support' AND (u.id=t.owner_id OR u.role='ADMIN' AND (k.admin_id IS NULL OR k.admin_id=u.id))"
            : "t.kind='doubts' AND (u.id=t.owner_id OR u.role='FACULTY')");
      link = "'/'||t.kind||'/'||t.id";
      break;
    case "ANNOUNCEMENT":
      from = "JOIN announcements a ON a.id=j.entity";
      where = `a.revision=j.version AND ${published} AND ${audience}`;
      link = "'/announcements/'||a.id";
      level = "a.priority";
      break;
    default:
      throw Error("Unsupported event");
  }
  return `SELECT u.id recipient,'/'||lower(u.role)||(${link}) link,${level} priority
 FROM notice_jobs j CROSS JOIN users u ${from} WHERE j.id=$1 AND ${active} AND ${where}`;
}
