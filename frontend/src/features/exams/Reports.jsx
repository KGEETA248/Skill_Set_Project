import { useState } from "react";
import { when } from "../learning/Files";
export const stage = (a, ts) =>
  a.status !== "Published"
    ? a.status
    : Date.parse(a.opens) > ts
      ? "Upcoming"
      : Date.parse(a.ends) <= ts
        ? "Ended"
        : "Available";
export const status = (t) =>
  !t.submitted
    ? "In progress"
    : t.result
      ? "Published"
      : t.complete
        ? "Result awaiting publication"
        : "Pending evaluation";
export function Pages({ rows, render }) {
  const [n, set] = useState(0),
    i = Math.min(n, Math.max(0, Math.ceil(rows.length / 10) - 1));
  return (
    <>
      {rows.slice(i * 10, i * 10 + 10).map(render)}
      {!rows.length ? (
        <small>No records</small>
      ) : (
        rows.length > 10 && (
          <div className="task-actions">
            <button disabled={!i} onClick={() => set(i - 1)}>
              Previous
            </button>
            Page {i + 1}
            <button
              disabled={i * 10 + 10 >= rows.length}
              onClick={() => set(i + 1)}
            >
              Next
            </button>
          </div>
        )
      )}
    </>
  );
}
export function Filter({ rows, keys, children }) {
  const [f, set] = useState({});
  return (
    <>
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            onChange={(e) => set({ ...f, q: e.target.value })}
          />
        </label>
        {keys.map((k) => (
          <label key={k}>
            {k}
            <select onChange={(e) => set({ ...f, [k]: e.target.value })}>
              <option value="">All</option>
              {[...new Set(rows.map((r) => r[k]).filter(Boolean))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {children(
        rows.filter(
          (r) =>
            keys.every((k) => !f[k] || r[k] === f[k]) &&
            r.search.toLowerCase().includes((f.q || "").toLowerCase()),
        ),
      )}
    </>
  );
}
function csv(rows) {
  const keys = [
    "title",
    "course",
    "subject",
    "batch",
    "faculty",
    "student",
    "student_id",
    "attempt",
    "status",
    "submitted",
    "score",
    "max",
    "percent",
    "outcome",
  ];
  const quote = (v) => {
    const s = String(v ?? "");
    return (
      '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
    );
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [
          keys.join(","),
          ...rows.map((r) => keys.map((k) => quote(r[k])).join(",")),
        ].join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "assessment-results.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function average(rows) {
  const scored = rows.filter((x) => x.score != null);
  return scored.length
    ? (scored.reduce((n, r) => n + r.score, 0) / scored.length).toFixed(2)
    : "—";
}
export function Reports({ list, student }) {
  const rows = list.flatMap((a) =>
    a.rows.flatMap((r) =>
      (r.attempts.length ? r.attempts : [null]).map((t) => ({
        search: a.title + " " + r.student + " " + r.student_id,
        title: a.title,
        course: a.course,
        subject: a.subject,
        batch: a.batch || "Course-wide",
        faculty: a.faculty,
        student: r.student,
        student_id: r.student_id,
        attempt: t?.num,
        status: t
          ? status(t)
          : ["Closed", "Ended"].includes(a.stage)
            ? "Absent"
            : "Not started",
        submitted: t?.submitted,
        score: t?.result?.total,
        max: a.config.total,
        percent: t?.result?.percent,
        outcome: t?.result?.outcome,
        eligible: r.eligible,
      })),
    ),
  );
  const runs = rows.filter((x) => x.attempt);
  const stats = {
    Quizzes: list.filter((a) => a.config.kind === "Quiz").length,
    Exams: list.filter((a) => a.config.kind === "Exam").length,
    ...Object.fromEntries(
      [
        "Draft",
        "Published",
        "Upcoming",
        "Available",
        "Closed",
        "Ended",
        "Archived",
      ].map((k) => [
        k,
        list.filter((a) => (k === "Published" ? a.status === k : a.stage === k))
          .length,
      ]),
    ),
    Eligible: new Set(rows.filter((r) => r.eligible).map((r) => r.student_id))
      .size,
    Attempts: runs.length,
    Submitted: runs.filter((t) => t.submitted).length,
    Evaluated: runs.filter(
      (t) => t.submitted && t.status !== "Pending evaluation",
    ).length,
    "Average marks": average(rows),
    ...Object.fromEntries(
      [
        "In progress",
        "Pending evaluation",
        "Published",
        "Pass",
        "Fail",
        "Absent",
      ].map((k) => [
        k === "Published" ? "Results" : k,
        rows.filter((r) => r.status === k || r.outcome === k).length,
      ]),
    ),
  };
  if (!student)
    stats["Published papers"] = list.filter(
      (a) => a.status === "Published",
    ).length;
  return (
    <>
      <div className="task-stats">
        {Object.entries(stats).map(([k, n]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <details className="panel">
        <summary>
          {student ? "My results and history" : "Performance reports"}
        </summary>
        <Filter
          rows={rows}
          keys={["course", "subject", "batch", "faculty", "status", "outcome"]}
        >
          {(filtered) => (
            <>
              <button className="textlink" onClick={() => csv(filtered)}>
                Download filtered CSV
              </button>
              {["course", "subject", "batch", "faculty"].map((k) => (
                <details key={k}>
                  <summary>By {k}</summary>
                  {[...new Set(filtered.map((x) => x[k]))].map((s) => {
                    const group = filtered.filter((x) => x[k] === s);
                    return (
                      <p key={s}>
                        {s} · {group.filter((r) => r.attempt).length} attempts ·
                        Average marks {average(group)}
                      </p>
                    );
                  })}
                </details>
              ))}
              <Pages
                rows={[...filtered].sort((a, b) =>
                  (b.submitted || "").localeCompare(a.submitted || ""),
                )}
                render={(r, i) => (
                  <p className="task-note" key={i}>
                    {r.title} · {r.student} · {r.status} · {when(r.submitted)}{" "}
                    {r.score != null &&
                      r.score + "/" + r.max + " · " + r.outcome}
                  </p>
                )}
              />
            </>
          )}
        </Filter>
      </details>
    </>
  );
}
