import { env } from "../../config/env.js";
import { pool } from "../../config/database.js";
import { transaction } from "../../common/auth.js";
import { logger } from "../../common/logger.js";
import { sendNotice } from "../../integrations/email/send.js";
import { one, newsScope } from "./policy.js";
import { recipients } from "./recipients.js";
import { processAwards } from "../completion/engine.js";
const mailEvents = [
  "Enrollment confirmed",
  "Batch allocated",
  "Batch reassigned",
  "Assignment published",
  "Assignment reminder",
  "Evaluation released",
  "Resubmission requested",
  "Resubmission reminder",
  "Assessment published",
  "Assessment reminder",
  "Result published",
  "Faculty response",
  "New private message",
  "Learning content published or updated",
  "New library book",
  "Course access expiry reminder",
];
async function schedule(db) {
  await db.query(`WITH due AS (SELECT id FROM announcements a WHERE status='SCHEDULED' AND publish_at<=now() AND (expires IS NULL OR expires>now()) AND ${newsScope} ORDER BY publish_at LIMIT 50 FOR UPDATE SKIP LOCKED),
 changed AS (UPDATE announcements a SET status='PUBLISHED',updated_at=now(),revision=revision+1 FROM due WHERE due.id=a.id RETURNING a.id,a.revision)
 INSERT INTO notice_jobs(category,event,entity,version) SELECT 'ANNOUNCEMENT','Announcement published',id,revision FROM changed`);
  // Only publications captured after installation seed deadlines. Re-evaluate extensions by revision.
  for (const [leads, category, label, source] of [
    [
      env.ASSIGNMENT_REMINDER_MINUTES,
      "ASSIGNMENT",
      "Assignment reminder",
      `SELECT a.id entity,NULL::uuid detail,a.revision,a.due_at deadline FROM assignments a WHERE a.status='PUBLISHED' AND a.available_at<=now() AND EXISTS(SELECT 1 FROM notice_jobs j WHERE j.entity=a.id AND j.event='Assignment published')`,
    ],
    [
      env.RESUBMISSION_REMINDER_MINUTES,
      "ASSIGNMENT",
      "Resubmission reminder",
      `SELECT j.entity,j.detail,1,r.due_at FROM notice_jobs j JOIN assignment_requests r ON r.work_id=j.detail WHERE j.event='Resubmission requested'`,
    ],
    [
      env.EXAM_REMINDER_MINUTES,
      "EXAMINATION",
      "Assessment reminder",
      `SELECT a.id,NULL::uuid,a.revision,a.opens FROM assessments a WHERE a.status='Published' AND EXISTS(SELECT 1 FROM notice_jobs j WHERE j.entity=a.id AND j.event='Assessment published')`,
    ],
    [
      env.ACCESS_REMINDER_MINUTES,
      "ENROLLMENT",
      "Course access expiry reminder",
      `SELECT j.entity,NULL::uuid,1,e.valid_until FROM notice_jobs j JOIN enrollments e ON e.order_id=j.entity WHERE j.event='Enrollment confirmed'`,
    ],
  ]) {
    for (const lead of new Set(leads))
      await db.query(
        `WITH targets(entity,detail,rev,deadline) AS (${source}) INSERT INTO notice_jobs(category,event,entity,detail,version,due,dedupe)
 SELECT $1,$2,entity,detail,CASE WHEN $1='ENROLLMENT' THEN NULL ELSE rev END,deadline-make_interval(mins=>$3),concat_ws('/', $2::text,entity,detail,extract(epoch FROM deadline),$3::int) FROM targets WHERE deadline-make_interval(mins=>$3)>now() ON CONFLICT(dedupe) DO UPDATE SET version=excluded.version WHERE notice_jobs.processed IS NULL AND notice_jobs.version IS DISTINCT FROM excluded.version`,
        [category, label, lead],
      );
  }
  await db.query(
    "UPDATE notices SET delivery='UNKNOWN',diagnostic='Interrupted send' WHERE delivery='SENDING' AND retry_at<now()",
  );
}
function configured(job) {
  if (!job.event.endsWith("reminder")) return true;
  const offsets =
    job.category === "ENROLLMENT"
      ? env.ACCESS_REMINDER_MINUTES
      : job.category === "EXAMINATION"
        ? env.EXAM_REMINDER_MINUTES
        : job.event === "Resubmission reminder"
          ? env.RESUBMISSION_REMINDER_MINUTES
          : env.ASSIGNMENT_REMINDER_MINUTES;
  return offsets.includes(Number(job.dedupe?.split("/").at(-1)));
}
async function processJob(db) {
  const job = await one(
    db,
    `SELECT * FROM notice_jobs WHERE processed IS NULL AND due<=now() AND retry_at<=now() AND attempts<6 ORDER BY due,id LIMIT 1 FOR UPDATE SKIP LOCKED`,
  );
  if (!job) return false;
  if (job.event.endsWith("reminder")) {
    if (!configured(job)) {
      await db.query("UPDATE notice_jobs SET processed=now() WHERE id=$1", [
        job.id,
      ]);
      return true;
    }
  }
  await db.query("SAVEPOINT processing");
  try {
    if (
      job.event === "Assignment published" &&
      (await one(
        db,
        `UPDATE notice_jobs j SET due=a.available_at FROM assignments a WHERE j.id=$1 AND a.id=j.entity AND a.status='PUBLISHED' AND a.available_at>now() RETURNING j.id`,
        [job.id],
      ))
    )
      return true;
    await db.query(
      `WITH eligible AS (${recipients(job)})
 INSERT INTO notices(recipient,job,link,priority,app,delivery)
 SELECT e.recipient,$1,e.link,e.priority,coalesce(s.app,true),
 CASE WHEN s.email AND ($3 OR ($2='ANNOUNCEMENT' AND e.priority<>'NORMAL')) THEN 'QUEUED' ELSE 'OFF' END
 FROM eligible e LEFT JOIN notice_settings s ON s.recipient=e.recipient AND s.category=$2
 ON CONFLICT(recipient,job) DO NOTHING`,
      [
        job.id,
        job.category,
        job.category === "CERTIFICATE" ||
          mailEvents.includes(job.event) ||
          job.category === "SUPPORT",
      ],
    );
    await db.query(
      "UPDATE notice_jobs SET processed=now(),failure=NULL WHERE id=$1",
      [job.id],
    );
  } catch {
    await db.query("ROLLBACK TO SAVEPOINT processing");
    await db.query(
      "UPDATE notice_jobs SET attempts=attempts+1,failure='Processing error',retry_at=now()+interval '1 minute'*(attempts+1) WHERE id=$1",
      [job.id],
    );
  }
  return true;
}
async function mail() {
  const n = await transaction(async (db) => {
    const item = await one(
      db,
      `SELECT j.*,n.id notice,n.recipient,n.attempts tries,n.link,u.email,s.email enabled FROM notices n JOIN notice_jobs j ON j.id=n.job JOIN users u ON u.id=n.recipient
 LEFT JOIN notice_settings s ON s.recipient=n.recipient AND s.category=j.category
 WHERE n.delivery='QUEUED' AND n.retry_at<=now() ORDER BY n.retry_at,n.id LIMIT 1 FOR UPDATE OF n SKIP LOCKED`,
    );
    if (!item) return;
    if (
      !item.enabled ||
      !configured(item) ||
      !(await one(
        db,
        `SELECT 1 FROM (${recipients(item)}) e WHERE e.recipient=$2`,
        [item.id, item.recipient],
      ))
    ) {
      await db.query("UPDATE notices SET delivery='SUPPRESSED' WHERE id=$1", [
        item.notice,
      ]);
      return;
    }
    await db.query(
      "UPDATE notices SET delivery='SENDING',attempts=attempts+1,retry_at=now()+interval '5 minutes' WHERE id=$1",
      [item.notice],
    );
    return item;
  });
  if (!n) return;
  let state = "SENT",
    error = null;
  try {
    await sendNotice(n);
  } catch (e) {
    const temporary =
      (e.responseCode >= 400 && e.responseCode < 500) ||
      ["EDNS", "ECONNECTION", "ECONNREFUSED"].includes(e.code) ||
      (e.command === "CONN" && e.code === "ETIMEDOUT");
    state = temporary
      ? n.tries < 4
        ? "QUEUED"
        : "FAILED"
      : e.responseCode >= 500 || ["EAUTH", "CONFIG"].includes(e.code)
        ? "FAILED"
        : "UNKNOWN";
    error = temporary
      ? "Temporary SMTP failure"
      : state === "UNKNOWN"
        ? "Check provider before retry"
        : "Check SMTP configuration or rejection";
  }
  await pool.query(
    `UPDATE notices SET delivery=$2,diagnostic=$3,sent_at=CASE WHEN $2='SENT' THEN now() END,retry_at=now()+interval '1 minute'*power(2,attempts-1) WHERE id=$1 AND delivery='SENDING'`,
    [n.notice, state, error],
  );
}
export function startNotices() {
  if (!pool || env.NODE_ENV !== "development") return;
  async function run() {
    try {
      await transaction(schedule);
      await processAwards().catch(() =>
        logger.warn("Award worker unavailable"),
      );
      for (let i = 0; i < 30; i++) if (!(await transaction(processJob))) break;
      await mail();
    } catch {
      logger.warn(
        "Communication worker unavailable. Check Development migrations and database.",
      );
    }
    setTimeout(run, 15000).unref();
  }
  setTimeout(run, 3000).unref();
}
