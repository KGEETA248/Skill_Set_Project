import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { transaction } from "../../common/auth.js";
import { lockActor, role, limit } from "../../middleware/access.js";
import { deliver } from "../learning/storage.js";
import { dashboard, catalogue, book, need } from "./catalogue.js";
import {
  parse,
  uuid,
  category,
  metadata,
  visibility,
  upload,
} from "./manage.js";

export const library = Router();
const filters = z.strictObject({
  q: z.string().max(180).default(""),
  course: uuid.optional(),
  subject: uuid.optional(),
  category: uuid.optional(),
  language: z.string().max(80).optional(),
  year: z.coerce.number().int().min(1).max(9999).optional(),
  status: z.enum(["ARCHIVED", "PUBLISHED", "DRAFT"]).optional(),
  section: z.enum(["reading", "saved", "faculty"]).optional(),
  sort: z
    .enum(["title", "author", "recent", "reading", "popular"])
    .default("recent"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
const json = (fn) => async (req, res) => res.json({ data: await fn(req) });
const file = (kind) => async (req, res) => {
  const b = await book(pool, req.user, parse(uuid, req.params.id));
  const cover = kind === "cover",
    version = cover ? b.cover_id : b.file_id;
  need(
    version && req.query.v === version && b.status !== "ARCHIVED",
    "File unavailable. Refresh the book.",
  );
  const download = req.query.download === "1";
  need(!download || (!cover && b.downloadable), "Download disabled.", 403);
  if (!cover && req.method === "GET" && req.user.role === "STUDENT") {
    res.once("finish", () => {
      if (res.statusCode === 200 || res.statusCode === 206)
        void pool
          .query(
            "INSERT INTO library_events(book_id,actor_id,file_id,action,revision) VALUES($1,$2,$3,$4,0)",
            [b.id, req.user.id, version, download ? "download" : "view"],
          )
          .catch(() => console.warn("Library usage event write failed."));
    });
  }
  deliver(
    req,
    res,
    cover
      ? {
          file_id: version,
          mime: b.cover_mime,
          filename: b.cover_name,
          status: b.status,
        }
      : b,
  );
};
const uploadLimit = limit(40);
for (const scope of ["admin", "faculty", "student"]) {
  const r = Router();
  library.use(
    "/" + scope + "/library",
    role(scope.toUpperCase()),
    (req, res, next) => {
      need(
        env.NODE_ENV === "development",
        "Private library storage is configured for Development only.",
        503,
      );
      next();
    },
    r,
  );
  r.get(
    "/dashboard",
    json((req) => dashboard(req.user)),
  );
  r.get(
    "/",
    json((req) => {
      const v = parse(filters, req.query);
      if (scope === "student")
        need(
          v.section !== "faculty" && v.sort !== "popular" && !v.status,
          "Invalid library filter.",
          400,
        );
      return catalogue(req.user, v);
    }),
  );
  r.get(
    "/:id",
    json((req) => book(pool, req.user, parse(uuid, req.params.id))),
  );
  for (const kind of ["pdf", "cover"]) {
    r.get("/:id/" + kind, file(kind));
    if (scope !== "student")
      r.put(
        "/:id/" + kind,
        uploadLimit,
        json((req) => upload(req, kind)),
      );
  }
  if (scope === "student") continue;
  if (scope === "admin") {
    r.post("/categories", json(category));
    r.patch("/categories/:id", json(category));
  }
  r.post("/", json(metadata));
  r.patch("/:id", json(metadata));
  r.post("/:id/status", json(visibility));
}
const page = z.number().int().positive();
const action = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("save"), active: z.boolean() }),
  z.strictObject({ type: z.literal("progress"), file: uuid, page }),
  z.strictObject({
    type: z.literal("bookmark"),
    file: uuid,
    page,
    active: z.boolean(),
  }),
  z.strictObject({ type: z.literal("forget"), file: uuid }),
]);
library.post(
  "/student/library/:id/activity",
  role("STUDENT"),
  json(async (req) => {
    const v = parse(action, req.body);
    return transaction(async (db) => {
      await lockActor(db, req);
      const id = parse(uuid, req.params.id);
      await db.query("SELECT id FROM library_books WHERE id=$1 FOR SHARE", [
        id,
      ]);
      const b = await book(db, req.user, id);
      const student = req.user.id;
      if (v.type === "save") {
        await db.query(
          "INSERT INTO library_saved(student_id,book_id,active) VALUES($1,$2,$3) ON CONFLICT(student_id,book_id) DO UPDATE SET active=excluded.active,updated_at=now()",
          [student, b.id, v.active],
        );
      } else {
        need(
          b.file_id === v.file && (!v.page || v.page <= b.pages),
          "Invalid page or PDF version. Refresh the book.",
          409,
        );
        if (v.type === "forget")
          await db.query(
            "UPDATE library_progress SET hidden=true,page=1 WHERE student_id=$1 AND file_id=$2",
            [student, v.file],
          );
        if (v.type === "progress")
          await db.query(
            "INSERT INTO library_progress(student_id,file_id,page) VALUES($1,$2,$3) ON CONFLICT(student_id,file_id) DO UPDATE SET page=excluded.page,hidden=false,last_read=now()",
            [student, v.file, v.page],
          );
        if (v.type === "bookmark")
          await db.query(
            "INSERT INTO library_bookmarks(student_id,file_id,page,active) VALUES($1,$2,$3,$4) ON CONFLICT(student_id,file_id,page) DO UPDATE SET active=excluded.active,updated_at=now()",
            [student, v.file, v.page, v.active],
          );
      }
      return { updated: true };
    });
  }),
);
