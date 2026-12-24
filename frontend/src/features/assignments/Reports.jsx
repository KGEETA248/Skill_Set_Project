import { Link, useSearchParams } from "react-router-dom";
import { Records } from "../profile/Account";
import { base, when } from "../learning/Files";
export function useFilters() {
  const [query, set] = useSearchParams();
  function change(k, v) {
    const next = new URLSearchParams(query);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    set(next, { replace: true });
  }
  return { query, change, clear: () => set({}, { replace: true }) };
}
export function Filters({ values, labels = {}, filter, student = false }) {
  const { query, change, clear } = filter;
  const key = student ? "student" : "q";
  return (
    <>
      <form
        className="task-actions"
        key={query.get(key) || ""}
        onSubmit={(e) => {
          e.preventDefault();
          change(key, e.target.elements.findText.value.trim());
        }}
      >
        <input
          type="search"
          name="findText"
          aria-label="Search"
          defaultValue={query.get(key) || ""}
          placeholder={student ? "Student name or ID" : "Assignment title"}
        />
        <button className="btn">Search</button>
        <button type="button" className="textlink" onClick={clear}>
          Clear filters
        </button>
      </form>
      <div className="filters">
        {Object.entries(values).map(([k, items]) => (
          <label key={k}>
            {labels[k] || k}
            <select
              value={query.get(k) || ""}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">
                {k === "sort" ? "Nearest deadline" : "All"}
              </option>
              {items.map((s) => (
                <option key={s} value={s}>
                  {s === "recent" ? "Recently assigned" : s}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </>
  );
}
export function Pager({ total, filter }) {
  const n = Number(filter.query.get("page") || 1);
  return (
    <div className="task-actions">
      <button
        className="textlink"
        disabled={n <= 1}
        onClick={() => filter.change("page", n - 1)}
      >
        Previous
      </button>
      Page {n} · {total} records
      <button
        className="textlink"
        disabled={n * 15 >= total}
        onClick={() => filter.change("page", n + 1)}
      >
        Next
      </button>
    </div>
  );
}
export const states = [
  "Pending",
  "Missing",
  "Awaiting evaluation",
  "Evaluated",
  "Resubmission required",
];
function Groups({ groups }) {
  return (
    <>
      {Object.entries(groups).map(([k, items]) => (
        <details className="panel" key={k}>
          <summary>By {k === "batch" ? "target batch" : k}</summary>
          {items.map((r, i) => (
            <section key={i} className="task-note">
              <strong>
                {r.label} · {r.count} assignments
              </strong>
              <p>
                {r.eligible} eligible · {r.submitted} submitted · {r.pending}{" "}
                pending · {r.missing} missing · {r.late} late
              </p>
              <p>
                {r.awaiting} awaiting evaluation · {r.evaluated} evaluated ·{" "}
                {r.requests} revisions requested
              </p>
              <small>Current roster submission rate · {r.completion}</small>
            </section>
          ))}
          {!items.length && <p>No assignment groups.</p>}
        </details>
      ))}
    </>
  );
}
export function Submissions({ ctx, id }) {
  const filter = useFilters();
  const suffix = id ? "/" + id + "/submissions" : "/reports/list";
  return (
    <Records path={ctx.path + suffix + "?" + filter.query}>
      {(data) => (
        <>
          <h2>{id ? "Roster and submissions" : "Assignment reports"}</h2>
          {!id && (
            <>
              <Groups groups={data.groups} />
              <p>
                Group totals cover all accessible assignments. The filters below
                apply to individual records and CSV.
              </p>
              <a
                className="textlink"
                href={base + ctx.path + "/reports/csv?" + filter.query}
                download
              >
                Export filtered records (CSV)
              </a>
            </>
          )}
          <Filters
            filter={filter}
            student
            labels={{ state: "Submission status", group: "Allocated batch" }}
            values={{ group: data.batches, state: [...states, "Late"] }}
          />
          {data.items.map((r) => (
            <article key={r.order_id + r.assignment_id} className="panel stack">
              <Link
                className="textlink"
                to={
                  ctx.path +
                  "/" +
                  r.assignment_id +
                  "/submissions/" +
                  r.order_id
                }
              >
                {r.student} →
              </Link>
              <small>
                {r.student_id} · {r.allocated_batch || "No current allocation"}{" "}
                {!r.eligible && " · Historical"}
              </small>
              {!id && (
                <p>
                  {r.title} · {r.course} / {r.subject} · {r.faculty}
                </p>
              )}
              <strong>
                {r.state}
                {r.late && " · Late"}
              </strong>
              <p>
                {r.submitted_at
                  ? "Version " + r.version + " · " + when(r.submitted_at)
                  : "No submission"}{" "}
                · Due {when(r.deadline)}
              </p>
              {r.released_at && <p>Released marks · {r.marks}</p>}
            </article>
          ))}
          {!data.items.length && <p>No matching roster entries.</p>}
          <Pager total={data.total} filter={filter} />
        </>
      )}
    </Records>
  );
}
