import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join, extname } from "node:path";
import { mkdir, open, unlink, stat, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Input, FilePathSource, MP4 } from "mediabunny";
import yauzl from "yauzl";
import { env } from "../../config/env.js";
import { fail, AuthError } from "../../common/auth.js";
import { requireValue } from "./scope.js";

const root = join(homedir(), ".private-learning", "skill-set-dev");
const types = {
  mp4: "video/mp4",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const limits = {
  lecture: env.LEARNING_VIDEO_MB * 1048576,
  material: env.LEARNING_DOCUMENT_MB * 1048576,
};
const invalid = () =>
  fail(
    415,
    "INVALID_FILE",
    "Check the file contents. Use H.264 MP4 with optional AAC, PDF, UTF-8 TXT, PNG, JPEG, DOCX or PPTX.",
  );
function office(path, ext) {
  return new Promise((resolve, reject) =>
    yauzl.open(path, { lazyEntries: true }, (error, zip) => {
      if (error) return reject(error);
      let bytes = 0,
        main = false,
        manifest = false;
      zip.on("error", reject);
      zip.on("entry", (entry) => {
        const name = entry.fileName;
        bytes += entry.uncompressedSize;
        if (
          zip.entryCount > 5000 ||
          bytes > 256 * 1048576 ||
          entry.isEncrypted() ||
          /vbaProject|embeddings\/|\.(exe|dll|com|bat|cmd|js|ps1|vbs|msi|scr|bin)$/i.test(
            name,
          )
        ) {
          zip.close();
          reject(Error("Unsafe archive"));
          return;
        }
        if (name === "[Content_Types].xml") manifest = true;
        if (
          name ===
          (ext === "docx" ? "word/document.xml" : "ppt/presentation.xml")
        )
          main = true;
        zip.readEntry();
      });
      zip.on("end", () =>
        main && manifest ? resolve() : reject(Error("Invalid package")),
      );
      zip.readEntry();
    }),
  );
}
async function inspect(path, ext) {
  if (ext === "mp4") {
    const input = new Input({
      source: new FilePathSource(path),
      formats: [MP4],
    });
    try {
      const video = await input.getPrimaryVideoTrack(),
        audio = await input.getPrimaryAudioTrack();
      if (
        !video ||
        (await video.getCodec()) !== "avc" ||
        (audio && (await audio.getCodec()) !== "aac")
      )
        invalid();
      const seconds = await input.computeDuration([video], {
        skipLiveWait: true,
      });
      if (!Number.isFinite(seconds) || seconds < 1 || seconds > 86400)
        invalid();
      return seconds;
    } finally {
      input.dispose();
    }
  }
  if (["docx", "pptx"].includes(ext)) await office(path, ext);
  else {
    const data = await readFile(path);
    if (ext === "txt") {
      if (data.includes(0)) invalid();
      new TextDecoder("utf8", { fatal: true }).decode(data);
    } else {
      const prefix = {
        pdf: "255044462d",
        jpg: "ffd8ff",
        jpeg: "ffd8ff",
        png: "89504e470d0a1a0a",
      }[ext];
      if (!data.subarray(0, 8).toString("hex").startsWith(prefix)) invalid();
    }
  }
  return null;
}
async function scan(path) {
  try {
    if (process.platform === "win32") {
      const scanner = join(
        process.env.ProgramFiles,
        "Windows Defender",
        "MpCmdRun.exe",
      );
      await promisify(execFile)(
        scanner,
        ["-Scan", "-ScanType", "3", "-File", path, "-DisableRemediation"],
        { windowsHide: true, timeout: 180000 },
      );
    } else
      await promisify(execFile)("clamdscan", ["--no-summary", path], {
        timeout: 180000,
      });
  } catch {
    fail(
      503,
      "SCAN_FAILED",
      "Security scan failed or detected a threat. Check the local scanner and retry.",
    );
  }
}
export async function removeUpload(id) {
  await unlink(join(root, id)).catch(() => {});
}
export async function receive(req, kind, validateDocument) {
  requireValue(
    req.is("application/octet-stream") &&
      req.get("X-Usage-Rights") === "confirmed",
    "Confirm permission to use the file.",
    400,
  );
  const name = String(req.query.name || "");
  if (!/^[\p{L}\p{N} _().-]{1,150}$/u.test(name) || name.includes(".."))
    fail(400, "FILENAME", "Use a simple filename without paths.");
  const ext = extname(name).slice(1).toLowerCase();
  if (
    !Object.hasOwn(types, ext) ||
    (kind === "lecture") !== (ext === "mp4") ||
    (req.get("X-File-Type") && req.get("X-File-Type") !== types[ext])
  )
    invalid();
  const size = Number(req.get("Content-Length"));
  requireValue(
    Number.isSafeInteger(size) && size > 0 && size <= limits[kind],
    "Empty file or upload exceeds the configured limit.",
    413,
  );
  const id = randomUUID(),
    path = join(root, id);
  let bytes = 0;
  try {
    await mkdir(root, { recursive: true, mode: 0o700 });
    const handle = await open(path, "wx", 0o600);
    try {
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > size) invalid();
        await handle.writeFile(chunk);
      }
    } finally {
      await handle.close();
    }
    if (bytes !== size) invalid();
    await scan(path);
    if ((await stat(path)).size !== size) invalid();
    let duration;
    try {
      duration = await inspect(path, ext);
    } catch {
      invalid();
    }
    const pages = validateDocument
      ? await validateDocument(await readFile(path))
      : null;
    return { id, name, mime: types[ext], bytes, duration, pages };
  } catch (error) {
    await removeUpload(id);
    if (error instanceof AuthError) throw error;
    fail(503, "STORAGE", "Private upload failed. Check disk access and retry.");
  }
}
export function deliver(req, res, item) {
  const download = req.query.download === "1";
  requireValue(item.file_id && item.status !== "ARCHIVED");
  const office = item.mime.includes("officedocument");
  requireValue(
    !(
      (office || download) &&
      req.user.role === "STUDENT" &&
      !item.downloadable
    ),
    "Download unavailable.",
    403,
  );
  if (download || office) res.attachment(item.filename);
  res.set({
    "Content-Type": item.mime,
    "Cache-Control": "private, no-store",
    "Content-Security-Policy":
      "default-src 'none'; frame-ancestors 'self'; sandbox",
    "X-Content-Type-Options": "nosniff",
  });
  res.sendFile(
    item.file_id,
    { root, acceptRanges: true, cacheControl: false, lastModified: false },
    (err) => {
      if (err && !res.headersSent)
        res.status(err.status === 416 ? 416 : 404).end();
      else if (err) res.destroy();
    },
  );
}
