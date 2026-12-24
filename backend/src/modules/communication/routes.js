import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { pool } from "../../config/database.js";
import { audit, transaction } from "../../common/auth.js";
import { role, limit, lockActor } from "../../middleware/access.js";
import { receive, deliver } from "../learning/storage.js";
import {
  access,
  canView,
  check,
  parse,
  uuid,
  numeric,
  rows,
  one,
  write,
  options,
  paging,
  channels,
  configurable,
} from "./policy.js";
import { list, detail, change, create, unreadSQL } from "./threads.js";
import { news, edit } from "./announcements.js";
import { reports } from "./reports.js";
export const communication = Router();
const read = (fn) => async (req, res) =>
  res.json({ data: await fn(pool, req.user, req) });
const spam = limit(80);
communication.use((req, res, next) => {
  check(env.NODE_ENV === "development", "Development only.", 503);
  next();
});
communication.get("/options", read(options));
communication.get("/reports", role("ADMIN"), read(reports));
communication.post(
  "/reports",
  role("ADMIN"),
  write(async (db, user, req) => {
    const v = parse(z.object({ post: numeric, reporter: uuid }), req.body);
    check(
      await one(
        db,
        "UPDATE post_reports SET reviewed=now(),reviewer=$3 WHERE post=$1 AND reporter=$2 AND reviewed IS NULL RETURNING post",
        [v.post, v.reporter, user.id],
      ),
    );
    await audit(db, "communication.review." + v.post, v.reporter, user.id);
    return { ok: true };
  }),
);
communication.get("/announcements", read(news));
communication.post("/announcements", spam, write(edit));
communication.get("/threads/:kind", read(list));
communication.post("/threads/:kind", spam, write(create));
communication.get("/threads/:kind/:id", read(detail));
communication.post("/threads/:kind/:id", spam, write(change));
communication.put("/uploads/:id/files", limit(15), async (req, res) => {
  check(parse(uuid, req.params.id) === req.user.id);
  check(
    /\.(pdf|docx|txt|jpe?g|png)$/i.test(String(req.query.name)) &&
      req.get("X-File-Type"),
    "Select PDF, DOCX, TXT, JPEG or PNG with a known file type.",
    415,
  );
  const f = await receive(req, "material");
  await transaction(async (db) => {
    await lockActor(db, req);
    await db.query(
      "INSERT INTO comm_files(id,owner_id,filename,mime,bytes) VALUES($1,$2,$3,$4,$5)",
      [f.id, req.user.id, f.name, f.mime, f.bytes],
    );
  });
  res.json({ data: { id: f.id, name: f.name } });
});
communication.get("/files/:id/file", async (req, res) => {
  const f = check(
    await one(
      pool,
      `SELECT f.id file_id,f.filename,f.mime,true downloadable FROM comm_files f JOIN users u ON u.id=$1 WHERE f.id=$2 AND f.claimed AND
 (EXISTS(SELECT 1 FROM posts p JOIN threads t ON t.id=p.thread WHERE p.file_id=f.id AND NOT p.hidden AND (NOT p.internal OR u.role='ADMIN') AND ${access})
 OR EXISTS(SELECT 1 FROM announcements a WHERE a.file_id=f.id AND a.status<>'ARCHIVED' AND (a.expires IS NULL OR a.expires>now()) AND ${canView}))`,
      [req.user.id, parse(uuid, req.params.id)],
    ),
  );
  deliver(req, res, f);
});
communication.get(
  "/notifications",
  read(async (db, user, req) => {
    const v = parse(
      paging.extend({
        category: z.enum(["", ...channels]).default(""),
        status: z.enum(["", "read", "unread"]).default(""),
        bell: z.literal("1").optional(),
      }),
      req.query,
    );
    const items = await rows(
      db,
      `SELECT n.id,n.created_at,n.seen,n.priority,n.link,j.category,j.event,j.entity FROM notices n JOIN notice_jobs j ON j.id=n.job
 WHERE n.recipient=$1 AND n.app AND n.archived IS NULL AND ($2='' OR j.category=$2)
 AND ($3='' OR ($3='read')=(n.seen IS NOT NULL)) ORDER BY n.id DESC LIMIT $4 OFFSET $5`,
      [user.id, v.category, v.status, v.bell ? 5 : 21, v.page * 20],
    );
    const { total } = await one(
      db,
      "SELECT count(*)::int total FROM notices WHERE recipient=$1 AND app AND seen IS NULL AND archived IS NULL",
      [user.id],
    );
    if (v.bell)
      return {
        items,
        total,
        messages:
          user.role === "ADMIN"
            ? 0
            : (await one(db, unreadSQL, [user.id])).total,
      };
    const settings = await rows(
      db,
      "SELECT category,app,email FROM notice_settings WHERE recipient=$1",
      [user.id],
    );
    return {
      items: items.slice(0, 20),
      more: items.length > 20,
      total,
      settings,
      channels,
      configurable,
    };
  }),
);
communication.post(
  "/notifications",
  write(async (db, user, req) => {
    const v = parse(
      z.discriminatedUnion("action", [
        z.object({
          action: z.literal("preferences"),
          category: z.enum(configurable),
          app: z.boolean(),
          email: z.boolean(),
        }),
        z.object({ action: z.literal("all") }),
        z.object({ action: z.enum(["read", "archive"]), id: numeric }),
      ]),
      req.body,
    );
    if (v.action === "preferences")
      await db.query(
        "INSERT INTO notice_settings(recipient,category,app,email) VALUES($1,$2,$3,$4) ON CONFLICT(recipient,category) DO UPDATE SET app=$3,email=$4,updated_at=now()",
        [
          user.id,
          v.category,
          ["ENROLLMENT", "BATCH"].includes(v.category) || v.app,
          v.email,
        ],
      );
    else if (v.action === "all")
      await db.query(
        "UPDATE notices SET seen=now() WHERE recipient=$1 AND app AND seen IS NULL AND archived IS NULL",
        [user.id],
      );
    else
      check(
        await one(
          db,
          `UPDATE notices SET seen=coalesce(seen,now()),archived=CASE WHEN $3 THEN now() ELSE archived END WHERE id=$1 AND recipient=$2 AND app RETURNING id`,
          [v.id, user.id, v.action === "archive"],
        ),
      );
    return { ok: true };
  }),
);
