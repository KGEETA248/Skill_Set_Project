import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { receive, removeUpload, deliver } from "../learning/storage.js";
import {
  parse,
  id,
  rev,
  need,
  check,
  row,
  task,
  participant,
  log,
  write,
} from "./policy.js";
import { editable, unchanged, writable } from "./workflow.js";
const ext = (req) =>
  String(req.query.name)
    .split(".")
    .pop()
    .toLowerCase()
    .replace(/^jpeg$/, "jpg");
const types = ["pdf", "docx", "pptx", "txt", "jpg", "png"];
export async function references(db, key) {
  return (
    await db.query(
      "SELECT id,filename,mime,bytes FROM assignment_files WHERE assignment_id=$1 AND work_id IS NULL AND retired_at IS NULL ORDER BY uploaded_at",
      [key],
    )
  ).rows;
}
async function owner(db, req, a) {
  if (req.user.role === "FACULTY") {
    unchanged(a, parse(rev, Number(req.query.revision)));
    await editable(db, a);
    return null;
  }
  const { entry, history } = await participant(db, req, a);
  const w = need(
    history.find((w) => w.id === req.query.work && !w.submitted_at),
  );
  check(
    writable(a, entry) && w.revision === Number(req.query.revision),
    "Submission closed or draft changed. Refresh to continue.",
  );
  return w.id;
}
async function update(req, file) {
  return write(req, async (db, a) => {
    const work = await owner(db, req, a);
    const retired = req.query.replace;
    if (retired) {
      const result = await db.query(
        "UPDATE assignment_files SET retired_at=now() WHERE id=$1 AND assignment_id=$2 AND work_id IS NOT DISTINCT FROM $3 AND retired_at IS NULL",
        [parse(id, retired), a.id, work],
      );
      need(result.rowCount);
    }
    if (file) {
      const count = await row(
        db,
        "SELECT count(*)::int total FROM assignment_files WHERE assignment_id=$1 AND work_id IS NOT DISTINCT FROM $2 AND retired_at IS NULL",
        [a.id, work],
      );
      check(
        count.total < env.ASSIGNMENT_FILE_LIMIT,
        "Attachment limit reached.",
      );
      check(
        !work || a.formats.includes(ext(req)),
        "Unsupported submission format.",
      );
      await db.query(
        "INSERT INTO assignment_files(id,assignment_id,work_id,uploader_id,filename,mime,bytes) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [file.id, a.id, work, req.user.id, file.name, file.mime, file.bytes],
      );
    } else need(retired, "Select an attachment.", 400);
    if (work)
      await db.query(
        "UPDATE assignment_work SET revision=revision+1,updated_at=now() WHERE id=$1",
        [work],
      );
    else {
      await db.query(
        "UPDATE assignments SET revision=revision+1,updated_at=now() WHERE id=$1",
        [a.id],
      );
      await log(
        db,
        req,
        a,
        file
          ? retired
            ? "attachment_replaced"
            : "attachment_added"
          : "attachment_removed",
        null,
        { file: file?.id, retired },
      );
    }
    return {
      message: file ? "File verified and attached." : "Attachment removed.",
    };
  });
}
export async function upload(req) {
  const a = await task(pool, req);
  const work = await owner(pool, req, a);
  need(
    req.get("X-File-Type") &&
      types.includes(ext(req)) &&
      (!work || a.formats.includes(ext(req))),
    "Choose a permitted document or image with a recognized file type.",
    415,
  );
  const file = await receive(req, "material");
  try {
    return await update(req, file);
  } catch (e) {
    const found = await pool
      .query("SELECT 1 FROM assignment_files WHERE id=$1", [file.id])
      .catch(() => null);
    if (found?.rowCount === 0) await removeUpload(file.id);
    throw e;
  }
}
export const remove = (req) => update(req, null);
export async function download(req, res) {
  const a = await task(pool, req);
  const file = need(
    await row(
      pool,
      `SELECT f.id file_id,f.mime,f.filename,w.submitted_at,o.user_id
 FROM assignment_files f LEFT JOIN assignment_work w ON w.id=f.work_id LEFT JOIN checkout_orders o ON o.id=w.order_id
 WHERE f.assignment_id=$1 AND f.id=$2 AND f.retired_at IS NULL AND (f.work_id IS NULL OR
 (CASE WHEN $3='STUDENT' THEN o.user_id=$4 ELSE w.submitted_at IS NOT NULL END))`,
      [a.id, parse(id, req.params.file), req.user.role, req.user.id],
    ),
  );
  deliver(req, res, { ...file, downloadable: true });
}
