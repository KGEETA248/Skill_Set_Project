import { z } from "zod";
import { audit } from "../../common/auth.js";
import {
  check,
  parse,
  uuid,
  optional,
  numeric,
  categories,
  priority,
  access,
  rows,
  one,
  paging,
  queue,
  claim,
} from "./policy.js";
const kindOf = (req) =>
  parse(z.enum(["doubts", "chat", "support"]), req.params.kind);
const unread = `(SELECT count(*)::int FROM posts p WHERE p.thread=t.id AND p.sender<>u.id AND p.id>coalesce((SELECT last_id FROM chat_reads WHERE thread=t.id AND reader=u.id),0))`;
export const unreadSQL = `SELECT coalesce(sum(${unread}),0)::int total FROM threads t JOIN users u ON u.id=$1 WHERE t.kind='chat' AND ${access}`;
const base = `FROM threads t JOIN users u ON u.id=$1 JOIN users o ON o.id=t.owner_id
 LEFT JOIN users f ON f.id=t.faculty_id LEFT JOIN users r ON r.id=t.responder
 LEFT JOIN courses c ON c.id=t.course_id LEFT JOIN subjects s ON s.id=t.subject_id LEFT JOIN batches b ON b.id=t.batch_id
 LEFT JOIN modules m ON m.id=t.module_id LEFT JOIN topics tp ON tp.id=t.topic_id LEFT JOIN learning_items l ON l.id=t.lecture_id
 LEFT JOIN tickets k ON k.thread=t.id LEFT JOIN users a ON a.id=k.admin_id LEFT JOIN payments pay ON pay.order_id=k.order_id
 WHERE t.kind=$2 AND ${access}`;
const cols = `t.*,o.full_name owner,o.role owner_role,f.full_name faculty,r.full_name responder_name,c.title course,s.name subject,b.name batch,m.name module,tp.name topic,l.title lecture,
 k.reference,k.category,k.priority,k.due_at,k.admin_id,a.full_name assignee,pay.payment_id,
 CASE WHEN t.kind='chat' THEN ${unread} END unread,
 (SELECT left(p.body,100) FROM posts p WHERE p.thread=t.id AND NOT p.hidden AND NOT p.internal ORDER BY id DESC LIMIT 1) preview`;
const own = (db, user, req, lock = false) =>
  one(
    db,
    `SELECT ${cols} ${base} AND t.id=$3 ${lock ? "FOR UPDATE OF t" : ""}`,
    [user.id, kindOf(req), parse(uuid, req.params.id)],
  );
const waiting = ["OPEN", "AWAITING_RESPONSE", "REOPENED"];
function transitions(t, user) {
  const admin = user.role === "ADMIN",
    faculty = user.role === "FACULTY",
    owner = user.id === t.owner_id;
  if (t.kind === "chat" || t.status === "CLOSED") return [];
  if (t.status === "RESOLVED")
    return admin || owner ? ["REOPENED", "CLOSED"] : [];
  if (t.kind === "support")
    return admin
      ? ["IN_PROGRESS", "WAITING_FOR_USER", "RESOLVED", "CLOSED"].filter(
          (x) => x !== t.status,
        )
      : [];
  if (admin) return ["CLOSED"];
  if (faculty)
    return [
      ...(t.first_reply && t.status !== "ANSWERED" ? ["ANSWERED"] : []),
      "RESOLVED",
      "CLOSED",
    ];
  return owner ? ["RESOLVED"] : [];
}
export async function list(db, user, req) {
  const kind = kindOf(req);
  const v = parse(
    paging.extend({
      course: optional,
      subject: optional,
      batch: optional,
      teacher: optional,
      category: z.string().max(60).default(""),
      priority: z.string().max(15).default(""),
      role: z.string().max(12).default(""),
      mine: z.enum(["yes", "no"]).default("no"),
    }),
    req.query,
  );
  const where = `${base} AND ($3='' OR concat_ws(' ',t.title,o.full_name,f.full_name,c.title,s.name,k.reference) ILIKE '%'||$3||'%' OR EXISTS(SELECT 1 FROM posts p WHERE p.thread=t.id AND NOT p.internal AND NOT p.hidden AND p.body ILIKE '%'||$3||'%'))
 AND ($4='' OR t.status=$4 OR $4='UNANSWERED' AND t.status IN ('OPEN','REOPENED','AWAITING_RESPONSE'))
 AND ($5::uuid IS NULL OR t.course_id=$5) AND ($6::uuid IS NULL OR t.subject_id=$6) AND ($7::uuid IS NULL OR t.batch_id=$7)
 AND ($8::uuid IS NULL OR t.responder=$8 OR EXISTS(SELECT 1 FROM posts p WHERE p.thread=t.id AND p.sender=$8 AND NOT p.internal))
 AND ($9='' OR k.category=$9) AND ($10='' OR k.priority=$10) AND ($11='' OR o.role=$11) AND ($12='no' OR t.owner_id=u.id)`;
  const args = [
    user.id,
    kind,
    v.q,
    v.status,
    v.course,
    v.subject,
    v.batch,
    v.teacher,
    v.category,
    v.priority,
    v.role,
    v.mine,
  ];
  const items = await rows(
    db,
    `SELECT ${cols} ${where} ORDER BY t.updated_at DESC,t.id LIMIT 21 OFFSET $13`,
    [...args, v.page * 20],
  );
  const stats =
    kind === "chat"
      ? []
      : await rows(
          db,
          `SELECT t.status,count(*)::int total,round(avg(extract(epoch FROM (t.first_reply-t.created_at))/60),1) minutes,
 round(avg(extract(epoch FROM (t.resolved_at-t.created_at))/60),1) resolution,
 count(*) FILTER(WHERE k.due_at<now() AND t.status NOT IN ('RESOLVED','CLOSED')) overdue
 ${where} GROUP BY t.status ORDER BY t.status`,
          args,
        );
  return { items: items.slice(0, 20), more: items.length > 20, stats, waiting };
}
export async function detail(db, user, req) {
  const t = check(await own(db, user, req));
  const { before } = parse(z.object({ before: numeric.optional() }), req.query);
  const posts = await rows(
    db,
    `SELECT p.id,p.sender,u.full_name,u.role,p.at,p.internal,p.hidden,CASE WHEN NOT hidden THEN body END body,
 f.id file_id,f.filename,f.mime,f.bytes,
 EXISTS(SELECT 1 FROM chat_reads h WHERE h.thread=p.thread AND h.reader<>p.sender AND h.last_id>=p.id) seen
 FROM posts p JOIN users u ON u.id=p.sender LEFT JOIN comm_files f ON f.id=p.file_id AND NOT p.hidden WHERE p.thread=$1
 AND ($2::boolean OR NOT p.internal) AND ($3::bigint IS NULL OR p.id<$3) ORDER BY p.id DESC LIMIT 31`,
    [t.id, user.role === "ADMIN", before],
  );
  const history = await rows(
    db,
    "SELECT h.action,h.at,u.full_name FROM thread_events h JOIN users u ON u.id=h.actor WHERE h.thread=$1 ORDER BY h.id DESC",
    [t.id],
  );
  return {
    t,
    posts: posts.slice(0, 30).reverse(),
    more: posts.length > 30,
    history,
    actions: transitions(t, user),
  };
}
const message = z.object({
  body: z.string().trim().min(1).max(5000),
  request_id: uuid,
  file: optional,
});
const title = z.string().trim().min(2).max(150);
const record = async (db, t, user, action) => {
  await db.query(
    "INSERT INTO thread_events(thread,actor,action) VALUES($1,$2,$3)",
    [t.id, user.id, action],
  );
  await audit(db, t.kind + "." + action, t.owner_id, user.id);
};
async function post(db, t, user, v, internal = false) {
  await db.query(
    "INSERT INTO posts(thread,sender,request_id,body,file_id,internal) VALUES($1,$2,$3,$4,$5,$6)",
    [
      t.id,
      user.id,
      v.request_id,
      v.body,
      await claim(db, user, v.file),
      internal,
    ],
  );
}
const repeated = (db, user, v) =>
  one(db, "SELECT thread id FROM posts WHERE sender=$1 AND request_id=$2", [
    user.id,
    v.request_id,
  ]);
export async function create(db, user, req) {
  const kind = kindOf(req),
    support = kind === "support",
    chat = kind === "chat";
  check(user.role === "STUDENT" || (support && user.role === "FACULTY"));
  const v = parse(
    support
      ? message.extend({
          title,
          category: z.enum(categories),
          course_id: optional,
          order_id: optional,
        })
      : (chat
          ? z.object({ faculty_id: uuid })
          : message.extend({
              title,
              visibility: z.enum(["PRIVATE", "COURSE", "BATCH"]),
              module_id: optional,
              topic_id: optional,
              lecture_id: optional,
            })
        ).extend({ course_id: uuid, subject_id: uuid, batch_id: optional }),
    req.body,
  );
  if (!chat) {
    const prior = await repeated(db, user, v);
    if (prior) {
      check(
        await one(db, `SELECT t.id ${base} AND t.id=$3`, [
          user.id,
          kind,
          prior.id,
        ]),
      );
      return prior;
    }
  }
  if (support) {
    if (v.course_id)
      check(
        await one(
          db,
          `SELECT 1 WHERE studying($1,$2,NULL) OR EXISTS(SELECT 1 FROM faculty_assignments WHERE faculty_id=$1 AND course_id=$2 AND ended_at IS NULL)`,
          [user.id, v.course_id],
        ),
      );
    if (v.order_id)
      check(
        await one(
          db,
          "SELECT 1 FROM checkout_orders o JOIN payments p ON p.order_id=o.id WHERE o.user_id=$1 AND o.id=$2 AND ($3::uuid IS NULL OR o.course_id=$3)",
          [user.id, v.order_id, v.course_id],
        ),
      );
  } else {
    check(
      await one(
        db,
        `SELECT 1 WHERE studying($1,$2,$4) AND comm_scope($2,$3,$4,$5,$6,$7) AND ($8::uuid IS NULL OR teaching($8,$2,$3,$4))`,
        [
          user.id,
          v.course_id,
          v.subject_id,
          v.batch_id,
          v.module_id,
          v.topic_id,
          v.lecture_id,
          v.faculty_id,
        ],
      ),
      "Choose an eligible subject, batch and contact.",
      403,
    );
    check(
      !v.visibility ||
        v.visibility === "PRIVATE" ||
        (v.visibility === "BATCH") === !!v.batch_id,
      "Check the discussion audience.",
      400,
    );
    if (chat) {
      const existing = await one(
        db,
        "SELECT id FROM threads WHERE kind='chat' AND owner_id=$1 AND faculty_id=$2 AND course_id=$3 AND subject_id=$4 AND batch_id IS NOT DISTINCT FROM $5",
        [user.id, v.faculty_id, v.course_id, v.subject_id, v.batch_id],
      );
      if (existing) return existing;
    }
  }
  const t = await one(
    db,
    `INSERT INTO threads(kind,owner_id,faculty_id,title,course_id,subject_id,batch_id,module_id,topic_id,lecture_id,visibility)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      kind,
      user.id,
      v.faculty_id,
      v.title || "Private conversation",
      v.course_id,
      v.subject_id,
      v.batch_id,
      v.module_id,
      v.topic_id,
      v.lecture_id,
      v.visibility || "PRIVATE",
    ],
  );
  if (support)
    await db.query(
      "INSERT INTO tickets(thread,category,priority,order_id) VALUES($1,$2,'NORMAL',$3)",
      [t.id, v.category, v.order_id],
    );
  if (!chat) {
    await post(db, t, user, v);
    await queue(
      db,
      support ? "SUPPORT" : "DOUBT",
      support ? "Ticket opened" : "New academic doubt",
      t.id,
      user.id,
    );
  }
  await record(db, t, user, "Created");
  return { id: t.id };
}
export async function change(db, user, req) {
  const t = check(await own(db, user, req, true));
  const { action } = parse(
    z.object({
      action: z.enum([
        "reply",
        "note",
        "report",
        "read",
        "manage",
        "status",
        "hide",
      ]),
    }),
    req.body,
  );
  const admin = user.role === "ADMIN",
    support = t.kind === "support",
    chat = t.kind === "chat";
  const kind = chat ? "CHAT" : support ? "SUPPORT" : "DOUBT";
  let status = t.status,
    label,
    responded = false;
  if (["read", "report", "hide"].includes(action)) {
    const id = parse(numeric, req.body.post);
    const p = check(
      await one(
        db,
        "SELECT sender FROM posts WHERE id=$1 AND thread=$2 AND NOT internal",
        [id, t.id],
      ),
    );
    if (action === "read") {
      check(chat);
      await db.query(
        "INSERT INTO chat_reads(thread,reader,last_id) VALUES($1,$2,$3) ON CONFLICT(thread,reader) DO UPDATE SET last_id=excluded.last_id,at=now() WHERE chat_reads.last_id<excluded.last_id",
        [t.id, user.id, id],
      );
    } else if (action === "report") {
      check(!support && p.sender !== user.id && !admin);
      await db.query(
        "INSERT INTO post_reports(post,reporter,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
        [
          id,
          user.id,
          parse(
            z.enum(["Spam", "Harassment", "Unsafe content", "Other"]),
            req.body.reason,
          ),
        ],
      );
      await audit(db, "communication.report", p.sender, user.id);
    } else {
      check(admin && kind === "DOUBT");
      await db.query("UPDATE posts SET hidden=true WHERE id=$1", [id]);
      await record(db, t, user, "Moderated post " + id);
    }
    return { ok: true };
  }
  if (action === "manage") {
    check(admin && support && status !== "CLOSED");
    const v = parse(
      z.object({
        priority,
        admin_id: optional,
        due_at: z.iso.datetime().nullable(),
      }),
      req.body,
    );
    if (v.admin_id)
      check(
        await one(
          db,
          "SELECT id FROM users WHERE id=$1 AND status='ACTIVE' AND role='ADMIN'",
          [v.admin_id],
        ),
      );
    check(
      await one(
        db,
        "UPDATE tickets SET priority=$2,admin_id=$3,due_at=$4 WHERE thread=$1 AND (priority,admin_id,due_at) IS DISTINCT FROM ($2,$3,$4) RETURNING thread",
        [t.id, v.priority, v.admin_id, v.due_at],
      ),
      "No changes.",
      409,
    );
    label =
      v.admin_id && v.admin_id !== t.admin_id
        ? "Ticket assigned"
        : "Ticket updated";
    await record(
      db,
      t,
      user,
      label +
        " · " +
        v.priority +
        " · " +
        (v.admin_id || "Unassigned") +
        " · " +
        (v.due_at || "No target"),
    );
  } else if (action === "status") {
    status = req.body.status;
    check(
      transitions(t, user).includes(status),
      "Transition unavailable. Refresh and retry.",
      409,
    );
    label =
      (support ? "Ticket " : "Doubt ") +
      status.toLowerCase().replaceAll("_", " ");
  } else {
    const internal = action === "note";
    check(!internal || (support && admin));
    check(support || !admin);
    const v = parse(message, req.body);
    const prior = await repeated(db, user, v);
    if (prior) {
      check(prior.id === t.id);
      return { ok: true };
    }
    check(
      !["CLOSED", "RESOLVED"].includes(status),
      "Reopen this thread before replying.",
      409,
    );
    await post(db, t, user, v, internal);
    if (internal) {
      await audit(db, "support.note", t.owner_id, user.id);
      return { ok: true };
    }
    responded = support ? admin : user.role === "FACULTY";
    if (!chat)
      status = support
        ? admin
          ? "WAITING_FOR_USER"
          : "IN_PROGRESS"
        : responded
          ? "ANSWERED"
          : "AWAITING_RESPONSE";
    label = chat
      ? "New private message"
      : support
        ? "Ticket reply"
        : responded
          ? "Faculty response"
          : "Doubt follow-up";
  }
  await db.query(
    `UPDATE threads SET status=$2,updated_at=clock_timestamp(),
 responder=CASE WHEN $3 AND first_reply IS NULL THEN $4 ELSE responder END,
 first_reply=CASE WHEN $3 THEN coalesce(first_reply,clock_timestamp()) ELSE first_reply END,
 resolved_at=CASE WHEN $2='RESOLVED' THEN clock_timestamp() WHEN $2='REOPENED' THEN NULL ELSE resolved_at END WHERE id=$1`,
    [t.id, status, responded && !chat, user.id],
  );
  if (t.status !== status) await record(db, t, user, t.status + " → " + status);
  await queue(db, kind, label, t.id, user.id);
  return { ok: true };
}
