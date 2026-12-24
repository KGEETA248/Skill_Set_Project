import { useRef, useState } from "react";
export const base = import.meta.env.VITE_API_BASE_URL || "/api/v1";
export const bytes = (n) => (n / 1048576).toFixed(2) + " MiB";
export const when = (d) => (d ? new Date(d).toLocaleString() : "—");
export const hierarchy = (i) =>
  [
    i.course,
    i.subject,
    i.module,
    i.topic,
    i.batch || "All enrolled students",
  ].join(" / ");
export const fileUrl = (path, i) =>
  base + path + "/" + i.id + "/file?v=" + i.file_id;
export function Preview({ item, path, student = false }) {
  if (!item.file_id || item.status === "ARCHIVED") return null;
  const url = fileUrl(path, item);
  const office = item.mime.includes("officedocument");
  return (
    <div className="stack min-w-0">
      <small className="break-all">
        {item.filename} · {bytes(item.bytes)} ·{" "}
        {item.filename.split(".").pop().toUpperCase()}
      </small>
      {item.kind === "lecture" ? (
        <video
          className="w-full rounded-xl bg-black"
          src={url}
          controls
          preload="metadata"
        />
      ) : (
        <>
          {!office && (
            <a className="textlink" href={url} target="_blank" rel="noreferrer">
              Preview in new tab ↗
            </a>
          )}
          {!student || item.downloadable ? (
            <a className="textlink" href={url + "&download=1"} download>
              Download material
            </a>
          ) : (
            office && <p>Office files require download permission.</p>
          )}
        </>
      )}
    </div>
  );
}
export function Upload({
  item,
  path,
  limit,
  refresh,
  slot = "file",
  assignment,
  onScanned,
}) {
  const [file, pick] = useState(null),
    [percent, progress] = useState(null),
    [message, say] = useState("");
  const request = useRef();
  const video = item.kind === "lecture";
  const extensions =
    assignment?.extensions ??
    (slot === "pdf"
      ? ".pdf"
      : slot === "cover"
        ? ".jpg,.jpeg,.png"
        : video
          ? ".mp4"
          : ".pdf,.txt,.png,.jpg,.jpeg,.docx,.pptx");
  function select(f) {
    if (percent !== null) return;
    pick(null);
    assignment?.pending(Boolean(f));
    say("");
    if (!f) return;
    if (
      !extensions.split(",").some((ext) => f.name.toLowerCase().endsWith(ext))
    )
      return say("Choose " + extensions);
    if (!f.size || f.size > limit)
      return say("Choose a nonempty file up to " + bytes(limit));
    pick(f);
  }
  async function send(e) {
    e.preventDefault();
    if (!file || percent !== null) return;
    if (
      item.file_id &&
      !window.confirm(
        "Replace the file and return this item to draft? Earlier viewing records will be retained.",
      )
    )
      return;
    say("");
    progress(0);
    try {
      const r = await fetch(base + "/auth/csrf", { cache: "no-store" });
      const { data } = await r.json();
      const xhr = new XMLHttpRequest();
      request.current = xhr;
      xhr.open(
        "PUT",
        base +
          path +
          "/" +
          item.id +
          "/" +
          slot +
          "?" +
          new URLSearchParams({
            name: file.name,
            revision: item.revision,
            ...assignment?.params,
          }),
      );
      xhr.setRequestHeader("X-CSRF-Token", data.csrf);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.setRequestHeader("X-Usage-Rights", "confirmed");
      if (file.type) xhr.setRequestHeader("X-File-Type", file.type);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable)
          progress(Math.floor((event.loaded / event.total) * 100));
      };
      xhr.responseType = "json";
      xhr.onload = () => {
        progress(null);
        if (xhr.status === 200) {
          pick(null);
          if (assignment) assignment.pending(false);
          if (onScanned) return onScanned(xhr.response.data);
          refresh(
            assignment
              ? "Scanned and attached to the draft."
              : "Upload verified. Preview the draft before publishing.",
          );
        } else
          say(
            xhr.response?.error?.message || "Upload failed. Retry or refresh.",
          );
      };
      xhr.onabort = () => {
        progress(null);
        say("Upload cancelled. Check the draft before retrying.");
      };
      xhr.onerror = () => {
        progress(null);
        say("Network error. Retry the upload.");
      };
      xhr.send(file);
    } catch {
      progress(null);
      say("Refresh your session and retry.");
    }
  }
  return (
    <form
      className="stack rounded-xl border border-dashed p-4"
      onSubmit={send}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        select(e.dataTransfer.files[0]);
      }}
    >
      <label>
        {item.file_id ? "Replace" : "Upload"} ·{" "}
        {video ? "MP4 (H.264 / AAC)" : extensions} · {bytes(limit)} maximum
        <input
          type="file"
          accept={extensions}
          disabled={percent !== null}
          onChange={(e) => select(e.target.files[0])}
        />
      </label>
      <small>
        {file
          ? file.name + " · " + bytes(file.size)
          : "Choose a file or drop it here"}
      </small>
      <label>
        <input type="checkbox" required /> I have permission to share this file.
      </label>
      {percent === null ? (
        <button className="btn" disabled={!file}>
          {message ? "Retry upload" : "Upload file"}
        </button>
      ) : (
        <>
          <progress max="100" value={percent} aria-label="Upload progress" />
          {percent === 100 ? "Scanning and validating…" : percent + "%"}
          {percent < 100 && (
            <button type="button" onClick={() => request.current?.abort()}>
              Cancel upload
            </button>
          )}
        </>
      )}
      {assignment && percent === null && (file || message) && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.form.reset();
            select(null);
          }}
        >
          Clear selection
        </button>
      )}
      <p role="status">{message}</p>
    </form>
  );
}
