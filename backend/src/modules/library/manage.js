import { z } from "zod";
import { pool } from "../../config/database.js";
import { transaction, audit, fail } from "../../common/auth.js";
import { lockActor } from "../../middleware/access.js";
import { book, validateLinks, need } from "./catalogue.js";
import { receive, removeUpload } from "../learning/storage.js";

export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success)
    fail(
      400,
      "LIBRARY_INPUT",
      "Check " +
        (result.error.issues[0].path.join(".") || "the submitted fields") +
        ".",
    );
  return result.data;
}
export const uuid = z.uuid(),
  rev = z.number().int().positive();
const text = (n) => z.string().trim().min(1).max(n);
const optional = z.string().trim().max(180).nullish();
const fields = {
  title: text(240),
  author: text(240),
  category_id: uuid,
  language: text(80),
  description: text(5000),
  rights: text(1200),
  year: z.number().int().min(1).max(9999).nullish(),
  edition: optional,
  publisher: optional,
  isbn: optional,
  downloadable: z.boolean(),
  mappings: z
    .array(z.strictObject({ course_id: uuid, subject_id: uuid.nullable() }))
    .min(1)
    .max(100),
};
async function locked(req, work) {
  return transaction(async (db) => {
    await lockActor(db, req);
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    return work(db);
  });
}
export async function category(req) {
  const id = req.params.id ? parse(uuid, req.params.id) : null;
  const v = parse(
    z.strictObject({
      name: text(120),
      description: z.string().trim().max(1200),
      active: z.boolean(),
    }),
    req.body,
  );
  return locked(req, async (db) => {
    need(
      !(
        await db.query(
          "SELECT 1 FROM library_categories WHERE lower(name)=lower($1) AND id IS DISTINCT FROM $2::uuid",
          [v.name, id],
        )
      ).rowCount,
      "Category name already exists.",
      409,
    );
    const row = await db.query(
      id
        ? "UPDATE library_categories SET name=$1,description=$2,active=$3,updated_at=now() WHERE id=$4 RETURNING id"
        : "INSERT INTO library_categories(name,description,active) VALUES($1,$2,$3) RETURNING id",
      id
        ? [v.name, v.description, v.active, id]
        : [v.name, v.description, v.active],
    );
    need(row.rowCount, "Category unavailable.");
    await audit(
      db,
      id ? "library.category_updated" : "library.category_created",
      null,
      req.user.id,
    );
    return row.rows[0];
  });
}
async function log(db, user, b, action, file = null) {
  await db.query(
    "INSERT INTO library_events(book_id,actor_id,file_id,action,revision) VALUES($1,$2,$3,$4,$5)",
    [b.id, user.id, file, action, b.revision],
  );
  await audit(db, "library." + action, b.owner_id, user.id);
  return { id: b.id, revision: b.revision };
}
async function current(db, req, revision) {
  const b = await book(db, req.user, parse(uuid, req.params.id));
  need(
    b.status !== "ARCHIVED" && b.revision === revision,
    "Archived or changed book. Refresh before editing.",
    409,
  );
  return b;
}
async function activeCategory(db, id) {
  need(
    (
      await db.query(
        "SELECT 1 FROM library_categories WHERE id=$1 AND active",
        [id],
      )
    ).rowCount,
    "Choose an active category.",
    409,
  );
}
export async function metadata(req) {
  const edit = !!req.params.id;
  const v = parse(
    z.strictObject(edit ? { ...fields, revision: rev } : fields),
    req.body,
  );
  return locked(req, async (db) => {
    const prior = edit ? await current(db, req, v.revision) : null;
    await activeCategory(db, v.category_id);
    await validateLinks(db, req.user, v.mappings);
    const args = [
      v.title,
      v.author,
      v.category_id,
      v.language,
      v.description,
      v.rights,
      v.year,
      v.edition,
      v.publisher,
      v.isbn,
      v.downloadable,
      prior?.id || req.user.id,
    ];
    const result = await db.query(
      (edit
        ? `UPDATE library_books SET title=$1,author=$2,category_id=$3,language=$4,description=$5,rights=$6,year=$7,edition=$8,publisher=$9,isbn=$10,downloadable=$11,status='DRAFT',revision=revision+1,updated_at=now() WHERE id=$12`
        : `INSERT INTO library_books(title,author,category_id,language,description,rights,year,edition,publisher,isbn,downloadable,owner_id)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`) +
        " RETURNING id,owner_id,revision",
      args,
    );
    const b = result.rows[0];
    if (edit)
      await db.query(
        "UPDATE library_mappings SET ended_at=now() WHERE book_id=$1 AND ended_at IS NULL",
        [b.id],
      );
    await db.query(
      `INSERT INTO library_mappings(book_id,course_id,subject_id)
 SELECT $1,course_id,subject_id FROM jsonb_to_recordset($2::jsonb) AS m(course_id uuid,subject_id uuid)`,
      [b.id, JSON.stringify(v.mappings)],
    );
    return log(db, req.user, b, edit ? "edited" : "created");
  });
}
export async function visibility(req) {
  const v = parse(
    z.strictObject({
      revision: rev,
      status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    }),
    req.body,
  );
  return locked(req, async (db) => {
    const b = await current(db, req, v.revision);
    need(b.status !== v.status, "No status change.", 409);
    if (v.status === "PUBLISHED") {
      need(req.user.role === "ADMIN", "Admin publication required.", 403);
      need(b.file_id && b.pages, "Upload a validated PDF first.", 409);
      await activeCategory(db, b.category_id);
      await validateLinks(db, req.user, b.mappings);
    }
    await db.query(
      "UPDATE library_books SET status=$2,revision=revision+1,updated_at=now(),published_at=CASE WHEN $2='PUBLISHED' THEN now() ELSE published_at END WHERE id=$1",
      [b.id, v.status],
    );
    return log(
      db,
      req.user,
      { ...b, revision: b.revision + 1 },
      v.status === "DRAFT" ? "unpublished" : v.status.toLowerCase(),
      b.file_id,
    );
  });
}
async function pages(buffer) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: new Uint8Array(buffer),
    stopAtErrors: true,
    useWasm: false,
    useWorkerFetch: false,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    if (!Number.isSafeInteger(doc.numPages) || doc.numPages < 1) throw Error();
    await doc.getPage(1);
    await doc.getPage(doc.numPages);
    return doc.numPages;
  } catch {
    fail(
      415,
      "INVALID_PDF",
      "Use an unencrypted readable PDF with a valid page count.",
    );
  } finally {
    await task.destroy();
  }
}
export async function upload(req, kind) {
  const revision = parse(rev, Number(req.query.revision));
  await current(pool, req, revision);
  const ext = String(req.query.name).split(".").pop().toLowerCase();
  const mime = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
  }[ext];
  need(
    (kind === "pdf" ? ext === "pdf" : ["jpg", "jpeg", "png"].includes(ext)) &&
      mime === req.get("X-File-Type"),
    "Choose a matching PDF or JPEG/PNG cover.",
    415,
  );
  const file = await receive(req, "material", kind === "pdf" ? pages : null);
  try {
    return await locked(req, async (db) => {
      const b = await current(db, req, revision);
      const old = await db.query(
        "UPDATE library_files SET replaced_at=now() WHERE book_id=$1 AND kind=$2 AND replaced_at IS NULL",
        [b.id, kind],
      );
      await db.query(
        "INSERT INTO library_files(id,book_id,uploader_id,kind,filename,mime,bytes,pages) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [
          file.id,
          b.id,
          req.user.id,
          kind,
          file.name,
          file.mime,
          file.bytes,
          file.pages,
        ],
      );
      await db.query(
        "UPDATE library_books SET status='DRAFT',updated_at=now(),revision=revision+1 WHERE id=$1",
        [b.id],
      );
      return log(
        db,
        req.user,
        { ...b, revision: b.revision + 1 },
        kind + (old.rowCount ? "_replaced" : "_uploaded"),
        file.id,
      );
    });
  } catch (error) {
    const found = await pool
      .query("SELECT 1 FROM library_files WHERE id=$1", [file.id])
      .catch(() => null);
    if (found?.rowCount === 0) await removeUpload(file.id);
    throw error;
  }
}
