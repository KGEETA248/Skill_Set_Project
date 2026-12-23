import { lazy, Suspense, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../context/Session";
import { account } from "../../api/account";
import { Records } from "../profile/Account";
import { base, bytes, when } from "../learning/Files";
import { Categories, Editor, Management } from "./Manage";
import "./library.css";
const Reader = lazy(() => import("./Reader"));
const file = (path, b, kind = "pdf") =>
  base +
  path +
  "/" +
  b.id +
  "/" +
  kind +
  "?v=" +
  (kind === "cover" ? b.cover_id : b.file_id);
function Cover({ b, path }) {
  return b.cover_id && b.status !== "ARCHIVED" ? (
    <img
      className="library-cover"
      loading="lazy"
      src={file(path, b, "cover")}
      alt=""
    />
  ) : (
    <div className="library-cover library-placeholder" aria-hidden="true">
      <small>SKILL SET</small>
      <strong>{b.title}</strong>
      <small>{b.author}</small>
    </div>
  );
}
function Actions({ b, path, student, send, busy }) {
  return (
    <div className="library-tools">
      {b.status !== "ARCHIVED" && b.file_id && (
        <Link className="btn" to={path + "/" + b.id + "/read"}>
          {student
            ? b.page
              ? "Continue reading"
              : "Read book"
            : "Preview PDF"}
        </Link>
      )}
      {student && (
        <button
          disabled={busy}
          onClick={() =>
            send("/" + b.id + "/activity", { type: "save", active: !b.saved })
          }
        >
          {b.saved ? "Remove saved book" : "Save book"}
        </button>
      )}
      {student && b.downloadable && (
        <a href={file(path, b) + "&download=1"} download>
          Download PDF
        </a>
      )}
    </div>
  );
}
function BookCard({ b, ...ctx }) {
  return (
    <article className="panel stack">
      <Link to={ctx.path + "/" + b.id}>
        <Cover b={b} path={ctx.path} />
        <h3>{b.title}</h3>
      </Link>
      <p>
        {b.author} · {b.category}
      </p>
      <small>
        {b.mappings
          ?.map((m) => [m.course, m.subject].filter(Boolean).join(" / "))
          .join(" · ")}
      </small>
      {!ctx.student && (
        <p>
          {b.status} · {b.contributor} · {b.views} views · {b.downloads}{" "}
          downloads
        </p>
      )}
      {ctx.student && b.page && (
        <small>
          Page {b.page} / {b.pages} · {when(b.last_read)}
        </small>
      )}
      <Link className="textlink" to={ctx.path + "/" + b.id}>
        Book details →
      </Link>
      <Actions b={b} {...ctx} />
    </article>
  );
}
function Details({ b, ...ctx }) {
  const { student, path, send, busy } = ctx;
  return (
    <>
      <article className="panel library-detail">
        <Cover b={b} path={path} />
        <div className="stack">
          <small>
            {b.category} · {b.language}
          </small>
          <h1>{b.title}</h1>
          <h3>{b.author}</h3>
          <p>{b.description}</p>
          <p>
            {[b.publisher, b.year, b.edition, b.isbn && "ISBN " + b.isbn]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>
            {b.mappings
              ?.map((m) => [m.course, m.subject].filter(Boolean).join(" / "))
              .join(" · ")}
          </p>
          <p>
            {b.file_id
              ? b.pages +
                " pages · " +
                bytes(b.bytes) +
                " · " +
                (b.downloadable ? "Download permitted" : "Read online")
              : "No PDF yet"}
          </p>
          <Actions b={b} {...ctx} />
          {student && b.page && (
            <>
              <small>
                Page {b.page} · Last opened {when(b.last_read)}
              </small>
              <button
                className="textlink"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Clear your reading position and remove this book from recent history?",
                    )
                  )
                    send("/" + b.id + "/activity", {
                      type: "forget",
                      file: b.file_id,
                    });
                }}
              >
                Remove from reading history
              </button>
            </>
          )}
        </div>
      </article>
      {!student && <Management book={b} {...ctx} />}
    </>
  );
}
function Shelf({ label, rows, path, reading }) {
  return (
    <section className="panel stack">
      <h3>{label}</h3>
      {rows.length ? (
        rows.map((b) => (
          <Link
            className="textlink"
            key={b.id}
            to={path + "/" + b.id + (reading ? "/read" : "")}
          >
            {b.title}
            {reading && " · p. " + b.page + " · " + when(b.last_read)} →
          </Link>
        ))
      ) : (
        <small>No titles yet.</small>
      )}
    </section>
  );
}
function Overview({ db, path, student }) {
  const courses = [...new Map(db.paths.map((p) => [p.course_id, p.course]))];
  const stats = student
    ? { "Available books": db.total, "Saved books": db.saved }
    : {
        "Total books": db.total,
        Published: db.PUBLISHED,
        Drafts: db.DRAFT,
        Archived: db.ARCHIVED,
        Categories: db.categories.length,
        Views: db.views,
        Downloads: db.downloads,
      };
  return (
    <>
      <div className="library-stats">
        {Object.entries(stats).map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="library-fields">
        <Shelf path={path} rows={db.recent} label="Recently added" />
        {student ? (
          <Shelf
            path={path}
            reading
            rows={db.reading}
            label="Continue reading"
          />
        ) : (
          <Shelf path={path} rows={db.popular} label="Most viewed" />
        )}
      </div>
      <details className="panel">
        <summary>Browse by course and subject</summary>
        {courses.map(([id, name]) => {
          const rows = db.paths.filter((p) => p.course_id === id);
          const total = rows.find((p) => !p.subject_id)?.count;
          return (
            <div key={id} className="stack">
              <Link className="textlink" to={path + "?course=" + id}>
                {name}{" "}
                {total === 0 ? "· No books" : total != null ? "· " + total : ""}
              </Link>
              {rows
                .filter((p) => p.subject_id)
                .map((p) => (
                  <Link
                    key={p.subject_id}
                    to={path + "?course=" + id + "&subject=" + p.subject_id}
                  >
                    {p.subject} · {p.count}
                  </Link>
                ))}
            </div>
          );
        })}
        {!courses.length && <p>No eligible courses.</p>}
      </details>
      {!student && (
        <details className="panel">
          <summary>Faculty contributions and recent activity</summary>
          {db.contributors.map((c, i) => (
            <p key={i}>
              {c.name} · {c.count} books
            </p>
          ))}
          {db.activity.map((a, i) => (
            <p key={i}>
              {when(a.created_at)} · {a.title} · {a.action}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
function Catalogue(ctx) {
  const { db, path, student, admin } = ctx;
  const [params, set] = useSearchParams();
  const val = (k) => params.get(k) || "";
  function change(k, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(k, value);
    else next.delete(k);
    if (k === "course") next.delete("subject");
    if (k !== "page") next.delete("page");
    set(next, { replace: true });
  }
  const page = Number(val("page") || 1);
  const options = {
    course: [...new Map(db.paths.map((p) => [p.course_id, p.course]))],
    subject: db.paths
      .filter(
        (p) =>
          p.subject_id && (!val("course") || val("course") === p.course_id),
      )
      .map((p) => [p.subject_id, p.course + " / " + p.subject]),
    category: db.categories.map((c) => [c.id, c.name]),
    ...(!student
      ? { status: ["PUBLISHED", "DRAFT", "ARCHIVED"].map((v) => [v, v]) }
      : {}),
  };
  function select(k, rows) {
    return (
      <label key={k}>
        {k}
        <select value={val(k)} onChange={(e) => change(k, e.target.value)}>
          <option value="">{k === "sort" ? "Recently added" : "All"}</option>
          {rows.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <h1>
        {student
          ? "Digital Library"
          : admin
            ? "Library management"
            : "My library contributions"}
      </h1>
      <Overview {...ctx} />
      {admin && <Categories {...ctx} categories={db.categories} />}
      {!student && (
        <details className="panel">
          <summary>Add a book</summary>
          <Editor {...ctx} />
        </details>
      )}
      <nav className="library-tools" aria-label="Collections">
        <Link to={path}>All books</Link>
        {student ? (
          <>
            <Link to={path + "?section=saved"}>Saved books</Link>
            <Link to={path + "?section=reading&sort=reading"}>
              Recently accessed
            </Link>
          </>
        ) : (
          admin && (
            <Link to={path + "?section=faculty"}>Faculty submissions</Link>
          )
        )}
      </nav>
      <h2>
        {{
          saved: "Saved books",
          reading: "Recently accessed",
          faculty: "Faculty submissions",
        }[val("section")] || "Catalogue"}
      </h2>
      <form
        key={val("q")}
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          change("q", e.target.elements.query.value.trim());
        }}
      >
        <input
          aria-label="Search books"
          type="search"
          maxLength={180}
          name="query"
          defaultValue={val("q")}
          placeholder="Title, author, ISBN or description"
        />
        <button className="btn">Search</button>
      </form>
      <div className="filters">
        {Object.entries(options).map(([k, rows]) => select(k, rows))}
        {select("sort", [
          ["title", "Title"],
          ["author", "Author"],
          ...(student
            ? [["reading", "Last opened"]]
            : [["popular", "Most viewed"]]),
        ])}
      </div>
      <Records path={path + "?" + params.toString()}>
        {(data) => (
          <>
            <div className="filters">
              {["language", "year"].map((k) =>
                select(
                  k,
                  data[k + "s"].map((v) => [v, v]),
                ),
              )}
            </div>
            <small>{data.total} books found</small>
            <div className="library-grid">
              {data.items.map((b) => (
                <BookCard key={b.id} b={b} {...ctx} />
              ))}
            </div>
            {!data.items.length && <p>No books match this selection.</p>}
            <div className="library-tools">
              <button
                disabled={page === 1}
                onClick={() => change("page", page - 1)}
              >
                Previous
              </button>{" "}
              Page {page}{" "}
              <button
                disabled={page * 12 >= data.total}
                onClick={() => change("page", page + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </Records>
    </>
  );
}
export function Library({ reading = false }) {
  const { user } = useSession(),
    { id } = useParams(),
    navigate = useNavigate(),
    client = useQueryClient();
  const path = "/" + user.role.toLowerCase() + "/library",
    student = user.role === "STUDENT",
    admin = user.role === "ADMIN";
  const [busy, lock] = useState(false),
    [message, say] = useState("");
  async function refresh(msg) {
    await client.invalidateQueries({
      queryKey: ["private", user.id],
      predicate: (q) => q.queryKey[2]?.startsWith?.(path),
    });
    say(msg);
  }
  async function send(suffix, values, method = "POST") {
    lock(true);
    say("");
    try {
      const result = await account(path + suffix, values, method);
      await refresh(
        suffix ? "Changes saved." : "Draft created. Add a PDF below.",
      );
      if (!suffix) navigate(path + "/" + result.id);
      return true;
    } catch (e) {
      say(e.message);
      return false;
    } finally {
      lock(false);
    }
  }
  const ctx = { student, admin, busy, send, refresh, path };
  return (
    <div className="library stack">
      {id && (
        <Link className="textlink" to={path}>
          ← Digital Library
        </Link>
      )}
      {message && (
        <p role="status" className="panel">
          {message}
        </p>
      )}
      {id ? (
        <Records path={path + "/" + id}>
          {(b) =>
            reading ? (
              <Suspense fallback={<p>Loading reader…</p>}>
                <Reader
                  key={b.file_id}
                  book={b}
                  path={path}
                  student={student}
                  url={file(path, b)}
                  close={() => {
                    refresh("");
                    navigate(path + "/" + id);
                  }}
                />
              </Suspense>
            ) : (
              <Records path={path + "/dashboard"}>
                {(db) => <Details {...ctx} db={db} b={b} />}
              </Records>
            )
          }
        </Records>
      ) : (
        <Records path={path + "/dashboard"}>
          {(db) => <Catalogue {...ctx} db={db} />}
        </Records>
      )}
    </div>
  );
}
