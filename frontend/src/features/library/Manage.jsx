import { useState } from "react";
import { Upload, when } from "../learning/Files";

export function Categories({ categories, send, busy }) {
  const [editing, edit] = useState(null),
    [query, search] = useState(""),
    [status, filter] = useState("");
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    const active = f.has("active");
    if (
      editing?.active &&
      !active &&
      !window.confirm(
        "Hide books in this category from Students until reactivated?",
      )
    )
      return;
    if (
      await send(
        "/categories" + (editing ? "/" + editing.id : ""),
        { name: f.get("name"), description: f.get("description"), active },
        editing ? "PATCH" : "POST",
      )
    ) {
      form.reset();
      edit(null);
    }
  }
  return (
    <details className="panel">
      <summary>Manage categories · {categories.length}</summary>
      <form className="stack" key={editing?.id || "create"} onSubmit={submit}>
        <label>
          Category name
          <input
            name="name"
            maxLength={120}
            required
            defaultValue={editing?.name}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            maxLength={1200}
            defaultValue={editing?.description}
          />
        </label>
        <label>
          <input
            type="checkbox"
            name="active"
            defaultChecked={editing?.active ?? true}
          />{" "}
          Active
        </label>
        <div className="row">
          <button className="btn" disabled={busy}>
            {editing ? "Save category" : "Create category"}
          </button>
          {editing && (
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <div className="row">
        <label>
          Find categories
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Visibility
          <select value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">All</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
        </label>
      </div>
      {categories
        .filter(
          (c) =>
            (!status || c.active === (status === "Active")) &&
            (c.name + " " + c.description)
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .map((c) => (
          <div className="row" key={c.id}>
            <strong>{c.name}</strong>
            <span>
              {c.active ? "Active" : "Inactive"} · {c.total} books
            </span>
            <button className="textlink" onClick={() => edit(c)}>
              Edit
            </button>
          </div>
        ))}
    </details>
  );
}
const key = (p) => p.course_id + ":" + (p.subject_id || "");
export function Editor({ book: b, db, send, busy }) {
  const categories = db.categories.filter((c) => c.active);
  if (!categories.length || !db.paths.length)
    return (
      <p>Active categories and an eligible course assignment are required.</p>
    );
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const mappings = f.getAll("link").map((k) => {
      const [course_id, subject] = k.split(":");
      return { course_id, subject_id: subject || null };
    });
    if (!mappings.length)
      return window.alert("Select at least one course or subject.");
    const fields = Object.fromEntries(f);
    delete fields.link;
    if (
      b?.status === "PUBLISHED" &&
      !window.confirm(
        "Editing returns this book to draft until Admin republishes it. Continue?",
      )
    )
      return;
    await send(
      b ? "/" + b.id : "",
      {
        ...fields,
        year: Number(fields.year) || null,
        downloadable: f.has("downloadable"),
        mappings,
        ...(b ? { revision: b.revision } : {}),
      },
      b ? "PATCH" : "POST",
    );
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="library-fields">
        {Object.entries({
          title: "Title",
          author: "Author",
          language: "Language",
          publisher: "Publisher",
          edition: "Edition",
          year: "Publication year",
          isbn: "ISBN",
        }).map(([field, label], n) => (
          <label key={field}>
            {label}
            {n < 3 ? " *" : ""}
            <input
              type={field === "year" ? "number" : "text"}
              name={field}
              min="1"
              max="9999"
              maxLength={
                field === "title" || field === "author"
                  ? 240
                  : field === "language"
                    ? 80
                    : 180
              }
              required={n < 3}
              defaultValue={b?.[field] || ""}
            />
          </label>
        ))}
        <label>
          Category *
          <select
            name="category_id"
            required
            defaultValue={b?.category_id || ""}
          >
            <option value="">Choose category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Description *
        <textarea
          name="description"
          maxLength={5000}
          required
          defaultValue={b?.description}
        />
      </label>
      <label>
        Source and distribution rights *
        <textarea
          name="rights"
          maxLength={1200}
          required
          defaultValue={b?.rights}
        />
      </label>
      <fieldset className="stack">
        <legend>Courses and subjects *</legend>
        <small>
          Each selection grants course-wide access. A subject groups the book
          within that course.
        </small>
        {db.paths.map((p) => (
          <label key={key(p)}>
            <input
              type="checkbox"
              name="link"
              value={key(p)}
              defaultChecked={b?.mappings.some((m) => key(m) === key(p))}
            />{" "}
            {p.course} · {p.subject || "Course reference"}
          </label>
        ))}
      </fieldset>
      <label>
        <input
          name="downloadable"
          type="checkbox"
          defaultChecked={b?.downloadable}
        />{" "}
        Permit PDF downloads
      </label>
      <button className="btn" disabled={busy}>
        {b ? "Save changes as draft" : "Create draft and add files"}
      </button>
    </form>
  );
}
export function Management({ book: b, db, admin, path, send, busy, refresh }) {
  function change(status, label) {
    if (
      window.confirm(
        label +
          " “" +
          b.title +
          "”?" +
          (status === "ARCHIVED" ? " Archival is permanent." : ""),
      )
    )
      send("/" + b.id + "/status", { revision: b.revision, status });
  }
  return (
    <>
      <section className="panel stack">
        <h2>Publication</h2>
        <p>
          {b.status} · {b.contributor} ({b.contributor_role})
        </p>
        <p>Source and rights · {b.rights}</p>
        <p>
          Created {when(b.created_at)} · Updated {when(b.updated_at)} · Last
          published {when(b.published_at)}
        </p>
        {b.file_id && (
          <p>
            PDF uploaded by {b.uploaded_by} · {when(b.uploaded_at)}
          </p>
        )}
        {!b.active && (
          <p>Inactive category. Students cannot access this title.</p>
        )}
        {b.status !== "ARCHIVED" && (
          <>
            {!admin && (
              <p>
                Admin reviews and publishes contributions. Changes return the
                book to draft.
              </p>
            )}
            <div className="row">
              {b.status === "PUBLISHED" ? (
                <button
                  className="textlink"
                  disabled={busy}
                  onClick={() => change("DRAFT", "Unpublish")}
                >
                  Unpublish
                </button>
              ) : (
                admin && (
                  <button
                    className="btn"
                    disabled={busy || !b.file_id || !b.active}
                    onClick={() => change("PUBLISHED", "Publish")}
                  >
                    {b.contributor_role === "FACULTY"
                      ? "Approve and publish"
                      : "Publish"}
                  </button>
                )
              )}
              <button
                className="textlink"
                disabled={busy}
                onClick={() => change("ARCHIVED", "Archive")}
              >
                Archive
              </button>
            </div>
            <details>
              <summary>Edit metadata and course access</summary>
              <Editor key={b.revision} book={b} {...{ send, busy, db }} />
            </details>
            <div className="library-fields">
              {["pdf", "cover"].map((slot) => (
                <div key={slot + b.revision}>
                  <h3>{slot === "pdf" ? "PDF book" : "Optional cover"}</h3>
                  <Upload
                    item={{
                      ...b,
                      file_id: slot === "pdf" ? b.file_id : b.cover_id,
                    }}
                    slot={slot}
                    limit={db.limit}
                    path={path}
                    refresh={refresh}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <details className="panel">
        <summary>Modification and publication history</summary>
        {b.history?.map((h) => (
          <p key={h.revision}>
            {when(h.at)} · {h.actor} · {h.action}
          </p>
        ))}
      </details>
    </>
  );
}
