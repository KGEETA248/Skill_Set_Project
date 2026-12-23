import { useState } from "react";
import { Records } from "../profile/Account";
import { account } from "../../api/account";
import { Preview, Upload, hierarchy, when } from "./Files";
function Editor({ item, db, save, busy }) {
  const [kind, set] = useState(item?.kind || "lecture"),
    [scope, choose] = useState("");
  const target = db.paths.find(
    (p) => p.topic_id + ":" + (p.batch_id || "") === scope,
  );
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      title: f.get("title"),
      description: f.get("description"),
      sequence: Number(f.get("sequence")),
      downloadable: f.has("downloadable"),
    };
    if (item)
      save("/" + item.id, { ...body, revision: item.revision }, "PATCH");
    else if (target)
      save("", {
        ...body,
        kind,
        topic: target.topic_id,
        batch: target.batch_id,
        lecture: f.get("lecture") || null,
      });
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      {!item && (
        <>
          <label>
            Content type
            <select value={kind} onChange={(e) => set(e.target.value)}>
              <option value="lecture">Recorded lecture</option>
              <option value="material">Study material</option>
            </select>
          </label>
          <label>
            Course / subject / module / topic / audience
            <select
              required
              value={scope}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Choose assigned topic</option>
              {db.paths.map((p) => (
                <option
                  key={p.topic_id + p.batch_id}
                  value={p.topic_id + ":" + (p.batch_id || "")}
                >
                  {hierarchy(p)}
                </option>
              ))}
            </select>
          </label>
          {kind === "material" && (
            <label>
              Attach to lecture
              <select key={scope} name="lecture">
                <option value="">Standalone material</option>
                {db.items
                  .filter(
                    (i) =>
                      i.kind === "lecture" &&
                      i.topic_id === target?.topic_id &&
                      i.batch_id === target?.batch_id &&
                      i.status !== "ARCHIVED",
                  )
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </>
      )}
      <label>
        Title
        <input
          required
          name="title"
          maxLength={160}
          defaultValue={item?.title}
        />
      </label>
      <label>
        Description
        <textarea
          required
          name="description"
          maxLength={4000}
          defaultValue={item?.description}
        />
      </label>
      <label>
        Display order
        <input
          type="number"
          name="sequence"
          min="1"
          max="100000"
          required
          defaultValue={item?.sequence || 1}
        />
      </label>
      {kind === "material" && (
        <label>
          <input
            name="downloadable"
            type="checkbox"
            defaultChecked={item?.downloadable}
          />{" "}
          Allow student downloads (required for Office files)
        </label>
      )}
      <button className="btn" disabled={busy}>
        {item ? "Save changes" : "Create draft"}
      </button>
    </form>
  );
}
function Overview({ items, subjects }) {
  const lectures = items.filter((i) => i.kind === "lecture");
  const totals = {
    "All lectures": lectures.length,
    Published: lectures.filter((i) => i.status === "PUBLISHED").length,
    Drafts: lectures.filter((i) => i.status === "DRAFT").length,
    Archived: lectures.filter((i) => i.status === "ARCHIVED").length,
    Materials: items.length - lectures.length,
  };
  const groups = [...new Map(subjects.map((s) => [s.course_id, s.course]))];
  const authors = [...new Map(items.map((i) => [i.owner_id, i.author]))];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Object.entries(totals).map(([k, n]) => (
          <div key={k} className="panel">
            <small>{k}</small>
            <h2>{n}</h2>
          </div>
        ))}
      </div>
      <details className="panel">
        <summary>Courses, subjects and Faculty contributions</summary>
        {groups.map(([id, name]) => (
          <section key={id}>
            <h3>
              {name} ·{" "}
              {
                items.filter(
                  (i) => i.course_id === id && i.status !== "ARCHIVED",
                ).length
              }{" "}
              current items
            </h3>
            {subjects
              .filter((s) => s.course_id === id)
              .map((s) => (
                <p key={s.subject_id}>
                  {s.subject || "No subjects"} ·{" "}
                  {
                    items.filter(
                      (i) =>
                        i.subject_id === s.subject_id &&
                        i.status !== "ARCHIVED",
                    ).length
                  }{" "}
                  items
                </p>
              ))}
          </section>
        ))}
        {authors.map(([id, name]) => (
          <p key={id}>
            {name} ·{" "}
            {items.filter((i) => i.owner_id === id && i.file_id).length} uploads
          </p>
        ))}
      </details>
      <details className="panel">
        <summary>Recent content activity</summary>
        {items
          .flatMap((i) =>
            i.history.map((h) => ({ ...h, title: i.title, id: i.id })),
          )
          .sort((a, b) => b.at.localeCompare(a.at))
          .slice(0, 12)
          .map((h) => (
            <p key={h.id + h.revision}>
              {when(h.at)} · {h.actor} · {h.action} · {h.title}
            </p>
          ))}
      </details>
    </>
  );
}
export function Studio({ faculty }) {
  const path = faculty ? "/faculty/learning" : "/admin/learning";
  return (
    <Records path={path}>
      {(db, reload) => <Workspace {...{ db, reload, faculty, path }} />}
    </Records>
  );
}
function Workspace({ db, reload, faculty, path }) {
  const [filters, set] = useState({}),
    [q, search] = useState(""),
    [busy, lock] = useState(false),
    [notice, say] = useState(""),
    [focus, show] = useState("");
  const keys = ["course", "subject", "author", "status", "kind"];
  const rows = db.items.filter(
    (i) =>
      keys.every((k) => !filters[k] || filters[k] === i[k]) &&
      [i.title, i.description, i.filename]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  async function refresh(message) {
    await reload();
    say(message);
  }
  async function save(url, body, method = "POST") {
    if (busy) return;
    lock(true);
    say("");
    try {
      const result = await account(path + url, body, method);
      if (!url) {
        set({});
        search("");
        show(result.id);
      }
      await refresh(
        url
          ? "Content saved."
          : "Draft saved. Open the draft to upload your file.",
      );
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <h1>{faculty ? "Teaching studio" : "Learning content"}</h1>
      <Overview {...db} />
      {faculty &&
        (db.paths.length ? (
          <details className="panel" key={focus}>
            <summary>New lecture or study material</summary>
            <Editor {...{ db, save, busy }} />
          </details>
        ) : (
          <p>
            No assigned topics. Ask Admin to check your assignment and
            curriculum.
          </p>
        ))}
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {keys.map((k) => (
          <label key={k}>
            {k === "author" ? "Faculty" : k}
            <select
              value={filters[k] || ""}
              onChange={(e) => set({ ...filters, [k]: e.target.value })}
            >
              <option value="">All</option>
              {[...new Set(db.items.map((i) => i[k]))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p role="status">{notice}</p>
      {!rows.length && <p>No matching learning content.</p>}
      {rows.map((i) => (
        <details
          className="panel stack"
          key={i.id}
          open={focus === i.id}
          onToggle={(e) => {
            if (e.currentTarget.open) show(i.id);
            else show((x) => (x === i.id ? "" : x));
          }}
        >
          <summary>
            {i.sequence}. {i.title} · {i.kind} · {i.status}
          </summary>
          <p>{hierarchy(i)}</p>
          <p>{i.description}</p>
          <p>
            {i.author} · Created {when(i.created_at)} · Updated{" "}
            {when(i.updated_at)} · Last published {when(i.published_at)}
          </p>
          {i.kind === "lecture" && (
            <p>
              Video ·{" "}
              {i.duration ? Math.round(i.duration) + " seconds" : "No upload"} ·{" "}
              {i.started} started · {i.completed} completed
            </p>
          )}
          {i.lecture_id && (
            <p>
              Attached to {db.items.find((l) => l.id === i.lecture_id)?.title}
            </p>
          )}
          {focus === i.id && <Preview item={i} path={path} />}
          {i.status !== "ARCHIVED" && (
            <>
              {faculty && (
                <>
                  <details>
                    <summary>Edit metadata</summary>
                    <Editor key={i.revision} item={i} {...{ db, save, busy }} />
                  </details>
                  <Upload
                    key={i.revision}
                    item={i}
                    path={path}
                    limit={db.limits[i.kind]}
                    refresh={refresh}
                  />
                </>
              )}
              <div className="row">
                {["PUBLISHED", "DRAFT", "ARCHIVED"]
                  .filter((status) => status !== i.status)
                  .map((status) => {
                    const label = {
                      PUBLISHED: "Publish",
                      DRAFT: "Unpublish",
                      ARCHIVED: "Archive",
                    }[status];
                    return (
                      <button
                        key={status}
                        className="textlink"
                        disabled={
                          busy || (!i.file_id && status === "PUBLISHED")
                        }
                        onClick={() => {
                          if (window.confirm(label + " " + i.title + "?"))
                            save("/" + i.id + "/status", {
                              status,
                              revision: i.revision,
                            });
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
              </div>
            </>
          )}
          <details>
            <summary>Change history</summary>
            {i.history.map((h) => (
              <p key={h.revision}>
                {when(h.at)} · {h.actor} · {h.action}
              </p>
            ))}
          </details>
        </details>
      ))}
    </>
  );
}
