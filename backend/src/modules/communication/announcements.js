import { z } from "zod";
import { audit } from "../../common/auth.js";
import {
  check,
  parse,
  optional,
  priority,
  newsScope,
  canEdit,
  canView,
  audience,
  published,
  rows,
  one,
  paging,
  queue,
  claim,
} from "./policy.js";
export const newsStats = `(SELECT count(*) FROM notices n JOIN notice_jobs j ON n.job=j.id WHERE j.category='ANNOUNCEMENT' AND j.entity=a.id AND j.version=a.revision) recipients,
 (SELECT count(*) FROM announcement_reads h WHERE h.item=a.id AND h.revision=a.revision) readers`;
export async function news(db, user, req) {
  const v = parse(
    paging.extend({ id: optional, priority: z.string().max(12).default("") }),
    req.query,
  );
  const items = await rows(
    db,
    `SELECT a.*,c.title course,s.name subject,b.name batch,author.full_name author,
 (${canEdit}) editable,(${published} AND ${audience}) readable,a.expires<=now() expired,
 f.filename,f.mime,f.bytes,h.at seen,
 CASE WHEN ${canEdit} THEN (SELECT row_to_json(stats) FROM (SELECT ${newsStats}) stats) END stats
 FROM announcements a JOIN users u ON u.id=$1 JOIN users author ON author.id=a.owner_id
 LEFT JOIN courses c ON c.id=a.course_id LEFT JOIN subjects s ON s.id=a.subject_id LEFT JOIN batches b ON b.id=a.batch_id
 LEFT JOIN comm_files f ON f.id=a.file_id LEFT JOIN announcement_reads h ON h.item=a.id AND h.revision=a.revision AND h.reader=u.id
 WHERE ${canView} AND ($2='' OR concat_ws(' ',a.title,a.body,c.title,b.name) ILIKE '%'||$2||'%')
 AND ($3='' OR a.status=$3) AND ($4::uuid IS NULL OR a.id=$4) AND ($5='' OR a.priority=$5)
 ORDER BY a.priority='URGENT' DESC,a.priority='HIGH' DESC,a.updated_at DESC,a.id LIMIT 21 OFFSET $6`,
    [user.id, v.q, v.status, v.id, v.priority, v.page * 20],
  );
  return { items: items.slice(0, 20), more: items.length > 20 };
}
const draft = z.object({
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(1).max(5000),
  priority,
  audience: z.enum(["ALL", "STUDENT", "ADMIN", "FACULTY", "ACADEMIC"]),
  course_id: optional,
  subject_id: optional,
  batch_id: optional,
  file: optional,
  expires: z.iso.datetime().nullable(),
});
export async function edit(db, user, req) {
  const { action, id, revision } = parse(
    z.object({
      action: z.enum([
        "save",
        "read",
        "publish",
        "schedule",
        "unpublish",
        "archive",
      ]),
      id: optional,
      revision: z.number().int().positive().optional(),
    }),
    req.body,
  );
  const a =
    id &&
    check(
      await one(
        db,
        `SELECT a.* FROM announcements a JOIN users u ON u.id=$1 WHERE a.id=$2 AND a.revision=$3 AND ${action === "read" ? "(" + published + " AND " + audience + ")" : canEdit} FOR UPDATE OF a`,
        [user.id, id, revision],
      ),
      "Announcement unavailable or changed. Refresh first.",
      409,
    );
  if (action === "read") {
    check(a);
    await db.query(
      "INSERT INTO announcement_reads(item,revision,reader) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
      [id, revision, user.id],
    );
    return { id };
  }
  check(user.role !== "STUDENT" && a?.status !== "ARCHIVED");
  let item;
  if (action === "save") {
    check(!a || a.status === "DRAFT");
    const v = parse(draft, req.body);
    if (v.audience === "ACADEMIC") {
      check(
        v.course_id &&
          (await one(
            db,
            "SELECT 1 WHERE comm_scope($1,$2,$3) AND ($4='ADMIN' OR teaching($5,$1,$2,$3))",
            [v.course_id, v.subject_id, v.batch_id, user.role, user.id],
          )),
        "Select an authorized academic audience.",
        403,
      );
    } else
      check(
        user.role === "ADMIN" && !v.course_id && !v.subject_id && !v.batch_id,
      );
    const file = v.file === a?.file_id ? v.file : await claim(db, user, v.file);
    const params = [
      v.title,
      v.body,
      v.priority,
      v.audience,
      v.course_id,
      v.subject_id,
      v.batch_id,
      v.expires,
      file,
      id || user.id,
    ];
    item = await one(
      db,
      id
        ? `UPDATE announcements SET title=$1,body=$2,priority=$3,audience=$4,course_id=$5,subject_id=$6,batch_id=$7,expires=$8,file_id=$9,revision=revision+1,updated_at=now() WHERE id=$10 RETURNING *`
        : "INSERT INTO announcements(title,body,priority,audience,course_id,subject_id,batch_id,expires,file_id,owner_id,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'DRAFT') RETURNING *",
      params,
    );
  } else {
    check(a);
    const when =
      action === "schedule"
        ? parse(z.iso.datetime(), req.body.publish_at)
        : null;
    const target = {
      schedule: "SCHEDULED",
      publish: "PUBLISHED",
      archive: "ARCHIVED",
      unpublish: "DRAFT",
    }[action];
    check(
      action === "archive" ||
        (action === "unpublish" ? a.status !== "DRAFT" : a.status === "DRAFT"),
    );
    item = check(
      await one(
        db,
        `UPDATE announcements a SET status=$2,revision=revision+1,updated_at=now(),
 publish_at=CASE WHEN $2='PUBLISHED' THEN now() WHEN $2='ARCHIVED' THEN publish_at ELSE $3 END
 WHERE id=$1 AND ($2 IN ('DRAFT','ARCHIVED') OR ((expires IS NULL OR expires>coalesce($3,now())) AND ($3::timestamptz IS NULL OR $3>now()) AND ${newsScope})) RETURNING *`,
        [id, target, when],
      ),
      "Check author access, publication and expiry times.",
      409,
    );
    if (target === "PUBLISHED")
      await queue(
        db,
        "ANNOUNCEMENT",
        "Announcement published",
        id,
        null,
        item.revision,
      );
  }
  await audit(db, "announcement." + action, item.owner_id, user.id);
  return { id: item.id };
}
