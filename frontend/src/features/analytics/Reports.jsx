import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../../context/Session";
import { account } from "../../api/account";
import "./reports.css";
const root = "/me/analytics";
const periods = [
  "All",
  "Today",
  "Last 7 days",
  "Last 30 days",
  "Current month",
  "Previous month",
  "Current year",
  "Custom",
];
const nice = (k) =>
  k
    .replaceAll("_", " ")
    .replace(/pct$/, " (%)")
    .replace(/inr$/, " (INR)")
    .replace(/^./, (x) => x.toUpperCase());
const display = (v) =>
  v == null || v === ""
    ? "—"
    : typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:/.test(v)
      ? new Date(v).toISOString().slice(0, 16).replace("T", " ") + " UTC"
      : String(v);
const links = {
  ADMIN: {
    courses: "Manage courses",
    "courses/create": "Create course",
    subjects: "Syllabus",
    batches: "Batches",
    students: "Students",
    payments: "Payment ledger",
    "assignments/reports": "Assignment reports",
    assessments: "Exam reports",
    "communication-reports": "Communication reports",
    certificates: "Eligibility and certificates",
  },
  FACULTY: {
    learning: "Upload lecture",
    assignments: "Create assignment",
    "assignments/reports": "Review submissions",
    assessments: "Create or grade a paper",
    doubts: "Respond to doubts",
    chat: "Messages",
    certificates: "Completion monitoring",
  },
  STUDENT: {
    courses: "My Courses",
    assignments: "Assignments",
    assessments: "Attempts and results",
    library: "Digital Library",
    payments: "Payment history and receipts",
    doubts: "My doubts",
    chat: "Messages",
    certificates: "Completion and certificates",
  },
};
function useReport(url) {
  const { user } = useSession();
  return useQuery({
    queryKey: ["private", user.id, user.role, url],
    queryFn: () => account(root + url),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}
function State({ q }) {
  return q.isError ? (
    <div role="alert">
      {q.error.message}{" "}
      <button className="textlink" onClick={() => q.refetch()}>
        Retry
      </button>
    </div>
  ) : (
    <p role="status">Loading report…</p>
  );
}
function Stats({ values }) {
  return (
    <dl className="insight-grid">
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <dt>{nice(k)}</dt>
          <dd>{v ?? "No data"}</dd>
        </div>
      ))}
    </dl>
  );
}
function Overview({ data, role }) {
  const { metrics, ...sections } = data.overview;
  return (
    <>
      <div>
        <h2>Current overview</h2>
        <small>
          Current state across your authorized scope. Report filters below apply
          only to the selected analysis.
        </small>
      </div>
      <Stats values={metrics} />
      <div className="admin-fields">
        {Object.entries(sections).map(([name, list]) => (
          <section key={name} className="card pad stack self-stretch">
            <h3>{nice(name)}</h3>
            {list?.length ? (
              list.map((x, i) => (
                <Link className="textlink" key={i} to={x.link}>
                  {x.label}
                  <br />
                  <small>{display(x.at)}</small>
                </Link>
              ))
            ) : (
              <small>No recent activity</small>
            )}
          </section>
        ))}
      </div>
      {role === "ADMIN" && (
        <p className="feedback">
          DEVELOPMENT — TEST CERTIFICATES · All issued documents here are test
          records.
        </p>
      )}
    </>
  );
}
const colors = [
  "#116b5c",
  "#294b88",
  "#965900",
  "#994564",
  "#514a9e",
  "#497022",
  "#635953",
  "#007487",
];
function Charts({ data }) {
  const dist = Object.entries(data.distribution || {}),
    rows = data.items.filter((x) => x[data.bar] != null).slice(0, 8);
  const max = Math.max(1, ...rows.map((x) => Number(x[data.bar])));
  const trend =
    data.period === "Current" ? [] : [...(data.trend || [])].reverse();
  const peak = Math.max(1, ...trend.map((t) => t.n)),
    first = Date.parse(trend[0]?.day),
    last = Date.parse(trend.at(-1)?.day);
  const pts = trend.map((t) => ({
    x: 18 + (364 * (Date.parse(t.day) - first)) / (last - first || 1),
    y: 124 - (100 * t.n) / peak,
    ...t,
  }));
  let offset = 0;
  return (
    <div className="chart-grid">
      {pts.length > 1 && (
        <figure className="card pad">
          <figcaption>Rows by {data.period.toLowerCase()} · UTC</figcaption>
          <svg
            viewBox="0 0 400 140"
            role="img"
            aria-label="Observed daily row counts"
          >
            <path d="M18 16 V124 H385" fill="none" stroke="#738780" />
            {pts.map((t, i) => (
              <g key={t.day}>
                {i > 0 &&
                  Date.parse(t.day) - Date.parse(pts[i - 1].day) ===
                    86400000 && (
                    <line
                      x1={pts[i - 1].x}
                      y1={pts[i - 1].y}
                      x2={t.x}
                      y2={t.y}
                      stroke="#116b5c"
                      strokeWidth="3"
                    />
                  )}
                <circle cx={t.x} cy={t.y} r="3.4" fill="#174d79">
                  <title>
                    {t.day} · {t.n} rows
                  </title>
                </circle>
              </g>
            ))}
          </svg>
          <small>
            {pts[0].day} — {pts.at(-1).day} · Scale 0–{peak} rows. Latest 60
            observed days. Gaps are unplotted.
          </small>
          <details>
            <summary>Daily values</summary>
            {pts.map((t) => (
              <p key={t.day}>
                {t.day} · {t.n}
              </p>
            ))}
          </details>
        </figure>
      )}
      {dist.length > 1 && (
        <figure className="card pad">
          <figcaption>Status · all matching rows</figcaption>
          <svg
            viewBox="0 0 120 120"
            className="mx-auto max-w-36"
            aria-hidden="true"
          >
            {dist.map(([k, n], i) => {
              const amount = (100 * n) / data.metrics.matching,
                start = offset;
              offset += amount;
              return (
                <circle
                  key={k}
                  cx="60"
                  cy="60"
                  r="45"
                  pathLength="100"
                  fill="none"
                  strokeWidth="20"
                  stroke={colors[i % colors.length]}
                  strokeDasharray={amount + " " + (100 - amount)}
                  strokeDashoffset={-start}
                  transform="rotate(-90 60 60)"
                >
                  <title>
                    {k} · {n}
                  </title>
                </circle>
              );
            })}
          </svg>
          {dist.map(([k, n], i) => (
            <p key={k}>
              <span style={{ color: colors[i % colors.length] }}>●</span> {k} ·{" "}
              {n}
            </p>
          ))}
        </figure>
      )}
      {!!rows.length && (
        <figure className="card pad">
          <figcaption>
            {nice(data.bar)} · first {rows.length} on page
          </figcaption>
          {rows.map((x, i) => (
            <label key={i}>
              {[x.title || x.batch || x.course || x.at, x.student]
                .filter(Boolean)
                .map(display)
                .join(" · ")}{" "}
              · {x[data.bar]}
              <progress
                value={x[data.bar]}
                max={data.bar.endsWith("_pct") ? Math.max(100, max) : max}
              />
            </label>
          ))}
        </figure>
      )}
    </div>
  );
}
function Grid({ data, page, go, sort, dir, change }) {
  const cols = Object.keys(data.items[0] || {});
  if (!cols.length)
    return <p role="status">No matching records. Try clearing the filters.</p>;
  return (
    <>
      <div
        className="admin-table"
        tabIndex={0}
        role="region"
        aria-label="Report table, scroll for more columns"
      >
        <table>
          <thead>
            <tr>
              {cols.map((k) => (
                <th
                  key={k}
                  aria-sort={
                    sort === k
                      ? dir === "desc"
                        ? "descending"
                        : "ascending"
                      : "none"
                  }
                >
                  <button onClick={() => change(k)}>
                    {k === "at"
                      ? data.period === "Current"
                        ? "As of"
                        : data.period
                      : nice(k)}{" "}
                    {sort === k ? (dir === "desc" ? "↓" : "↑") : "↕"}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((row, i) => (
              <tr key={i}>
                {cols.map((k) => (
                  <td key={k} data-label={k === "at" ? data.period : nice(k)}>
                    {display(row[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        <button
          className="textlink"
          disabled={page === 1}
          onClick={() => go(page - 1)}
        >
          ← Previous
        </button>
        Page {page} of {Math.ceil(Number(data.metrics.matching) / 20)}
        <button
          className="textlink"
          disabled={page * 20 >= data.metrics.matching}
          onClick={() => go(page + 1)}
        >
          Next →
        </button>
      </div>
    </>
  );
}

const notes = {
  Payments:
    "Captured amounts use confirmation time. Unverified orders use creation time. Refunds are cumulative on matching captures. Failed attempts and reconciliation history begin in Phase 13. Earlier data is unavailable.",
  Enrollments:
    "Current state of the selected confirmation cohort. Unique Students may hold multiple enrollments. No separate revocation history.",
  Assignments:
    "One row per eligible Student and available task. Latest submitted version only. Pending grades have no score.",
  Assessments:
    "One row per eligible Student and paper. Latest submitted attempt, released results only. Pass and fail exclude ungraded results and papers with no threshold.",
  Learning:
    "Current-file verified viewing. A date range selects latest access and excludes never-started work.",
  Notifications:
    "SENT indicates SMTP acceptance. Inbox delivery is unconfirmed. Read and unread count in-app rows including archived history.",
  Completion:
    "Current earned state for the selected enrollment cohort. See Course completion for live eligibility and outstanding requirements.",
  Content:
    "Current file viewers are distinct enrollments. Material access events begin in Phase 13. Earlier data is unavailable.",
  Messages: "Daily totals only. Trend rows represent observed days.",
  Support:
    "Elapsed minutes exclude missing timestamps. Internal notes are excluded.",
};
function Report({ name, reset }) {
  const [filter, set] = useState({}),
    [period, choose] = useState("All"),
    [page, turn] = useState(1),
    [sort, order] = useState("at"),
    [dir, direction] = useState("desc"),
    [error, say] = useState("");
  const params = new URLSearchParams({
    ...filter,
    report: name,
    page,
    sort,
    direction: dir,
  });
  const q = useReport("/rows?" + params);
  const data = q.data,
    financial = name.startsWith("Payments");
  function apply(e) {
    e.preventDefault();
    const v = Object.fromEntries(
      [...new FormData(e.currentTarget)].filter(([, x]) => x),
    );
    set(v);
    turn(1);
    say("");
  }
  async function download() {
    try {
      const r = await fetch(
        (import.meta.env.VITE_API_BASE_URL || "/api/v1") +
          root +
          "/export?" +
          params,
        { cache: "no-store" },
      );
      if (!r.ok) {
        say((await r.json()).error?.message || "Export unavailable.");
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = "Skill-Set-" + name + ".csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      say("Export failed. Retry when connected.");
    }
  }
  return (
    <>
      {financial && (
        <>
          <p className="simulation">
            RAZORPAY TEST MODE — SIMULATED TRANSACTIONS
          </p>
          <p>
            Production collections · INR 0.00. Only TEST records contribute to
            simulated totals. UNKNOWN indicates missing order-specific mode
            evidence and is excluded from both.
          </p>
        </>
      )}
      {name === "Certificates" && (
        <p className="simulation">
          DEVELOPMENT — TEST CERTIFICATES · No production achievements
        </p>
      )}
      {notes[name] && <p>{notes[name]}</p>}
      <form className="admin-fields" onSubmit={apply}>
        <label>
          Search
          <input type="search" name="search" maxLength={220} />
        </label>
        {data?.period !== "Current" && (
          <Select
            label="UTC period"
            name="period"
            options={periods}
            value={period}
            onChange={(e) => choose(e.target.value)}
          />
        )}
        {period === "Custom" &&
          ["from", "to"].map((x) => (
            <label key={x}>
              {nice(x)} · inclusive
              <input name={x} type="date" required />
            </label>
          ))}
        {Object.entries(data?.filters || {}).map(([k, arr]) => (
          <Select
            label={nice(k)}
            key={k}
            name={k}
            options={["", ...arr]}
            defaultValue={filter[k] || ""}
          />
        ))}
        <button className="btn" disabled={q.isFetching}>
          Apply filters
        </button>
        <button type="button" className="textlink" onClick={reset}>
          Clear filters
        </button>
      </form>
      {!data || q.isError ? (
        <State q={q} />
      ) : (
        <>
          <small>
            {data.period === "Current"
              ? "Current snapshot · no historical reconstruction"
              : "Date basis · " + data.period + " UTC"}{" "}
            · Refreshed {display(data.refreshed)}
          </small>
          <div className="row">
            <button
              className="textlink"
              disabled={q.isFetching}
              onClick={() => q.refetch()}
            >
              {q.isFetching ? "Refreshing…" : "Refresh report"}
            </button>
            <button
              className="btn"
              disabled={!data.items.length || data.metrics.matching > 1000}
              onClick={download}
            >
              Export applied filters · CSV
            </button>
          </div>
          {data.metrics.matching > 1000 && (
            <small>Narrow to 1,000 matching rows to export.</small>
          )}
          {error && <p role="alert">{error}</p>}
          <Stats values={data.metrics} />
          <Charts data={data} />
          <Grid
            data={data}
            page={page}
            go={turn}
            sort={sort}
            dir={dir}
            change={(k) => {
              order(k);
              direction(sort === k && dir === "desc" ? "asc" : "desc");
              turn(1);
            }}
          />
        </>
      )}
    </>
  );
}
function Select({ options, label, ...props }) {
  return (
    <label>
      {label}
      <select {...props}>
        {options.map((x) => (
          <option value={x} key={x}>
            {x || "All"}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Reports({ dashboard = false }) {
  const { user } = useSession(),
    role = user.role;
  const [name, choose] = useState(
      role === "ADMIN"
        ? "Enrollments"
        : role === "FACULTY"
          ? "Assignments"
          : "Learning",
    ),
    [key, bump] = useState(0);
  const q = useReport("");
  if (!q.data || q.isError) return <State q={q} />;
  const prefix = "/" + role.toLowerCase() + "/";
  return (
    <div className="stack analytics">
      {!dashboard && <h1>Reports Centre</h1>}
      <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        {Object.entries(links[role]).map(([k, v]) => (
          <Link key={k} to={prefix + k}>
            {v}
          </Link>
        ))}
        {dashboard && <Link to={prefix + "reports"}>Reports Centre</Link>}
      </nav>
      {dashboard && (
        <>
          <div className="row">
            <small>Updated {display(q.data.refreshed)}</small>
            <button className="textlink" onClick={() => q.refetch()}>
              Refresh overview
            </button>
          </div>
          <Overview data={q.data} role={role} />
        </>
      )}
      {q.data.reminders && (
        <small>
          Reminder timing ·{" "}
          {["Assignments", "Assessments", "Access", "Resubmissions"]
            .map(
              (x, i) => x + (q.data.reminders[i] ? " configured" : " pending"),
            )
            .join(" · ")}
        </small>
      )}
      <h2>{dashboard ? "Explore reports" : "Choose a report"}</h2>
      <Select
        options={q.data.reports}
        label="Report"
        value={name}
        onChange={(e) => choose(e.target.value)}
      />
      <Report key={name + key} name={name} reset={() => bump(key + 1)} />
    </div>
  );
}
