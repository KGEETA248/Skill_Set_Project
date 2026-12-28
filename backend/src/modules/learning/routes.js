import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { audit, transaction, fail } from "../../common/auth.js";
import { lockActor, role, limit } from "../../middleware/access.js";
import { enrollment, hierarchyFor, list, requireValue } from "./scope.js";
import { receive, removeUpload, deliver, limits } from "./storage.js";

export const learning = Router();
const id = z.uuid(),
  revision = z.number().int().positive();
function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success)
    fail(
      400,
      "INVALID_CONTENT",
      "Check the content fields, identifiers and playback values.",
    );
  return result.data;
}
const metadata = {
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(4000),
  sequence: z.number().int().min(1).max(100000),
  downloadable: z.boolean(),
};
const creation = z.strictObject({
  ...metadata,
  topic: id,
  batch: id.nullable(),
  lecture: id.nullable(),
  kind: z.enum(["lecture", "material"]),
});
const one = async (db, user, key, order = null) =>
  requireValue((await list(db, user, { id: parse(id, key), order }))[0]);
const conflict = (ok, message) => requireValue(ok, message, 409);
async function lock(db, req) {
  await lockActor(db, req);
  await db.query("SELECT pg_advisory_xact_lock(704203)");
}
async function record(db, user, item, action) {
  await db.query(
    "INSERT INTO learning_events(item_id,actor_id,action,revision) VALUES($1,$2,$3,$4)",
    [item.id, user.id, action, item.revision],
  );
  await audit(db, "learning." + action, item.owner_id, user.id);
  return item;
}
async function change(req, expected, mutate) {
  return transaction(async (db) => {
    await lock(db, req);
    const item = await one(db, req.user, req.params.id);
    conflict(
      item.status !== "ARCHIVED" && item.revision === expected,
      "Content changed or archived. Refresh before editing.",
    );
    const action = await mutate(db, item);
    const updated = (
      await db.query(
        "UPDATE learning_items SET revision=revision+1,updated_at=now() WHERE id=$1 RETURNING id,owner_id,revision",
        [item.id],
      )
    ).rows[0];
    return record(db, req.user, updated, action);
  });
}
for (const name of ["faculty", "admin", "student"]) {
  const path = "/" + name + "/learning";
  learning.use(path, role(name.toUpperCase()), (req, res, next) => {
    if (env.NODE_ENV !== "development")
      fail(503, "PRIVATE_STORAGE", "Development storage only.");
    next();
  });
  if (name === "student") continue;
  learning.get(path, async (req, res) =>
    res.json({
      data: {
        ...(await hierarchyFor(pool, req.user)),
        items: await list(pool, req.user),
        limits,
      },
    }),
  );
  learning.get(path + "/:id", async (req, res) =>
    res.json({ data: await one(pool, req.user, req.params.id) }),
  );
  learning.get(path + "/:id/file", async (req, res) =>
    deliver(req, res, await one(pool, req.user, req.params.id)),
  );
  learning.post(path + "/:id/status", async (req, res) => {
    const v = parse(
      z.strictObject({
        revision,
        status: z.enum(["PUBLISHED", "DRAFT", "ARCHIVED"]),
      }),
      req.body,
    );
    const data = await change(req, v.revision, async (db, item) => {
      conflict(item.status !== v.status, "Status is already set.");
      if (v.status === "PUBLISHED") {
        conflict(item.file_id, "Upload a verified file first.");
        const { paths } = await hierarchyFor(db, {
          id: item.owner_id,
          role: "FACULTY",
        });
        conflict(
          paths.some(
            (p) => p.topic_id === item.topic_id && p.batch_id === item.batch_id,
          ),
          "Active teaching assignment required.",
        );
        if (item.lecture_id)
          conflict(
            (await one(db, req.user, item.lecture_id)).status === "PUBLISHED",
            "Publish the attached lecture first.",
          );
      }
      await db.query(
        "UPDATE learning_items SET status=$1,published_at=CASE WHEN $1='PUBLISHED' THEN now() ELSE published_at END WHERE id=$2",
        [v.status, item.id],
      );
      return v.status.toLowerCase();
    });
    res.json({ data });
  });
}
learning.post("/faculty/learning", async (req, res) => {
  const v = parse(creation, req.body);
  const data = await transaction(async (db) => {
    await lock(db, req);
    const { paths } = await hierarchyFor(db, req.user);
    requireValue(
      paths.some((p) => p.topic_id === v.topic && p.batch_id === v.batch),
      "Choose an assigned topic and batch.",
      403,
    );
    conflict(
      v.kind === "material" || (!v.lecture && !v.downloadable),
      "Invalid lecture settings.",
    );
    if (v.lecture) {
      const parent = await one(db, req.user, v.lecture);
      conflict(
        parent.kind === "lecture" &&
          parent.topic_id === v.topic &&
          parent.batch_id === v.batch &&
          parent.status !== "ARCHIVED",
        "Choose a lecture within this topic and batch.",
      );
    }
    const item = (
      await db.query(
        `INSERT INTO learning_items(owner_id,topic_id,batch_id,lecture_id,kind,title,description,sequence,downloadable)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,owner_id,revision`,
        [
          req.user.id,
          v.topic,
          v.batch,
          v.lecture,
          v.kind,
          v.title,
          v.description,
          v.sequence,
          v.downloadable,
        ],
      )
    ).rows[0];
    return record(db, req.user, item, v.kind + "_created");
  });
  res.status(201).json({ data });
});
learning.patch("/faculty/learning/:id", async (req, res) => {
  const v = parse(z.strictObject({ ...metadata, revision }), req.body);
  const data = await change(req, v.revision, async (db, item) => {
    conflict(
      item.kind === "material" || !v.downloadable,
      "Lectures are view only.",
    );
    await db.query(
      "UPDATE learning_items SET title=$2,description=$3,sequence=$4,downloadable=$5 WHERE id=$1",
      [item.id, v.title, v.description, v.sequence, v.downloadable],
    );
    return "metadata_updated";
  });
  res.json({ data });
});
learning.put("/faculty/learning/:id/file", limit(40), async (req, res) => {
  const item = await one(pool, req.user, req.params.id);
  const expected = parse(revision, Number(req.query.revision));
  conflict(
    item.revision === expected && item.status !== "ARCHIVED",
    "Refresh before uploading.",
  );
  const file = await receive(req, item.kind);
  try {
    const data = await change(req, expected, async (db, current) => {
      await db.query(
        "UPDATE learning_files SET replaced_at=now() WHERE item_id=$1 AND replaced_at IS NULL",
        [current.id],
      );
      await db.query(
        "INSERT INTO learning_files(id,item_id,filename,mime,bytes,duration) VALUES($1,$2,$3,$4,$5,$6)",
        [file.id, current.id, file.name, file.mime, file.bytes, file.duration],
      );
      await db.query("UPDATE learning_items SET status='DRAFT' WHERE id=$1", [
        current.id,
      ]);
      return current.kind + (current.file_id ? "_replaced" : "_uploaded");
    });
    res.json({ data });
  } catch (error) {
    // A lost commit response must never cause deletion of a referenced file.
    const found = await pool
      .query("SELECT 1 FROM learning_files WHERE id=$1", [file.id])
      .catch(() => null);
    if (found?.rowCount === 0) await removeUpload(file.id);
    throw error;
  }
});

const studentPath = "/student/learning/:order";
learning.get(studentPath, async (req, res) => {
  const order = parse(id, req.params.order);
  const course = await enrollment(pool, req.user, order);
  res.json({
    data: {
      course,
      items: await list(pool, req.user, { order }),
      threshold: env.LEARNING_WATCH_PERCENT,
    },
  });
});
learning.get(studentPath + "/:id", async (req, res) =>
  res.json({
    data: await one(pool, req.user, req.params.id, parse(id, req.params.order)),
  }),
);
learning.get(studentPath + "/:id/file", async (req, res) => {
  const order = parse(id, req.params.order);
  const item = await one(pool, req.user, req.params.id, order);
  if (item.kind === "material" && req.method === "GET") {
    const download =
      req.query.download === "1" || item.mime?.includes("officedocument");
    res.once("finish", () => {
      if (
        res.statusCode === 200 ||
        (res.statusCode === 206 &&
          res.getHeader("Content-Range")?.startsWith("bytes 0-"))
      )
        void pool
          .query(
            "INSERT INTO material_access(order_id,item_id,file_id,downloaded) VALUES($1,$2,$3,$4)",
            [order, item.id, item.file_id, download],
          )
          .catch(() => console.warn("Material access recording unavailable."));
    });
  }
  deliver(req, res, item);
});
learning.post(studentPath + "/:id/progress", async (req, res) => {
  const order = parse(id, req.params.order);
  const v = parse(
    z.strictObject({
      file: id,
      position: z.number().min(0).max(86401),
      sync: z.boolean(),
    }),
    req.body,
  );
  const data = await transaction(async (db) => {
    await lockActor(db, req);
    const item = await one(db, req.user, req.params.id, order);
    conflict(
      item.kind === "lecture" &&
        item.file_id === v.file &&
        item.duration &&
        v.position <= item.duration + 1,
      "Video changed or invalid playback position.",
    );
    const position = Math.min(item.duration, v.position);
    const keys = [order, item.id, v.file];
    await db.query(
      "INSERT INTO lecture_progress(order_id,item_id,file_id,position) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [...keys, position],
    );
    const prior = (
      await db.query(
        "SELECT position::float8,extract(epoch FROM clock_timestamp()-last_seen)::float8 elapsed FROM lecture_progress WHERE order_id=$1 AND item_id=$2 AND file_id=$3 FOR UPDATE",
        keys,
      )
    ).rows[0];
    const delta = position - prior.position;
    // Seek and first sync grant no credit. Union unique playback intervals at up to 2x.
    const credit =
      !v.sync && delta > 0 && delta <= 25 && delta <= prior.elapsed * 2.05;
    return (
      await db.query(
        `WITH coverage AS (
 SELECT watched + CASE WHEN $5 THEN nummultirange(numrange(position,$4,'[)')) ELSE '{}'::nummultirange END ranges
 FROM lecture_progress WHERE order_id=$1 AND item_id=$2 AND file_id=$3),
 total AS (SELECT ranges,coalesce((SELECT sum(upper(r)-lower(r)) FROM unnest(ranges) r),0) n FROM coverage)
 UPDATE lecture_progress SET watched=ranges,seconds=n,position=$4,last_seen=clock_timestamp(),
 completed_at=coalesce(completed_at,CASE WHEN n>=$6::numeric THEN clock_timestamp() END)
 FROM total WHERE order_id=$1 AND item_id=$2 AND file_id=$3
 RETURNING position::float8,seconds::float8,last_seen,completed_at`,
        [
          ...keys,
          position,
          credit,
          (item.duration * env.LEARNING_WATCH_PERCENT) / 100,
        ],
      )
    ).rows[0];
  });
  res.json({ data });
});
