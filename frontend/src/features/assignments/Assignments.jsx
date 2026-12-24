import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
import { Records } from "../profile/Account";
import { when } from "../learning/Files";
import { AssignmentForm } from "./Forms";
import { Detail, Review } from "./Details";
import { Filters, Pager, Submissions, states, useFilters } from "./Reports";
import "./assignments.css";

function Dashboard({ data, ctx, filter }) {
  const values = { ...data.filters, sort: ["recent"] };
  if (ctx.student) {
    delete values.status;
    delete values.faculty;
    values.state = states;
  }
  const labels = {
    assignments: "Total assignments",
    eligible: "Eligible student tasks",
    pending: "Not submitted",
    late: "Late",
    awaiting: "Awaiting evaluation",
    requests: "Revisions requested",
    completion: "Submission rate",
    upcoming: "Upcoming deadlines",
    overdue: "Overdue",
  };
  return (
    <>
      <h1>{ctx.student ? "My assignments" : "Assignments"}</h1>
      <div className="task-stats">
        {Object.entries(data.summary).map(([k, v]) => (
          <div key={k}>
            <small>{labels[k] || k.toLowerCase()}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <small>
        Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}.
        Counts use the latest final version. Missing work is included in not
        submitted.
      </small>
      {!ctx.student && (
        <Link className="textlink" to={ctx.path + "/reports"}>
          Reports and CSV export →
        </Link>
      )}
      {ctx.faculty && (
        <>
          <details className="panel">
            <summary>Assigned courses, subjects and batches</summary>
            {data.scope.paths.map((p) => (
              <p key={p.subject_id + p.batch_id}>
                {p.course} / {p.subject} / {p.batch || "All enrolled Students"}
              </p>
            ))}
          </details>
          {data.scope.paths.length ? (
            <details className="panel">
              <summary>Create assignment</summary>
              <AssignmentForm scope={data.scope} ctx={ctx} />
            </details>
          ) : (
            <p>
              No active subject scope. Ask Admin to check teaching assignments.
            </p>
          )}
        </>
      )}
      <details className="panel">
        <summary>
          {ctx.student
            ? "Recent released feedback"
            : "Recent assignment activity"}
        </summary>
        {data.recent.map((r, i) => (
          <div className="task-note" key={i}>
            {ctx.student ? (
              <>
                <Link to={ctx.path + "/" + r.id}>
                  {r.title} · {when(r.me.released_at)}
                </Link>
                <p>{r.me.feedback}</p>
              </>
            ) : (
              <p>
                {r.title} · {r.actor} · {r.action.replaceAll("_", " ")} ·{" "}
                {when(r.created_at)}
              </p>
            )}
          </div>
        ))}
        {!data.recent.length && <p>No recent activity.</p>}
      </details>
      <Filters
        values={values}
        filter={filter}
        labels={{
          clock: "Deadline",
          state: "Submission status",
          status: "Publication",
        }}
      />
      <div className="task-grid">
        {data.items.map((a) => (
          <article className="panel stack" key={a.id}>
            <small>
              {a.status} · {a.clock}
            </small>
            <Link className="textlink" to={ctx.path + "/" + a.id}>
              <h2>{a.title}</h2>
            </Link>
            <p>
              {a.course} / {a.subject} / {a.batch}
            </p>
            <p>
              {a.faculty} · {a.maximum} marks
            </p>
            <small>
              {a.published_at
                ? "Assigned " + when(a.assigned_at)
                : "Created " + when(a.created_at)}
            </small>
            <strong>Due {when(a.deadline)}</strong>
            {a.me ? (
              <div className="task-note">
                {a.me.state}
                {a.me.late && " · Late"}
                {a.me.released_at && " · " + a.me.marks + " / " + a.maximum}
              </div>
            ) : (
              <p>
                {a.counts.submitted} submitted · {a.counts.awaiting} awaiting
                evaluation · {a.counts.requests} revisions requested
              </p>
            )}
            <Link to={ctx.path + "/" + a.id} className="textlink">
              Open assignment →
            </Link>
          </article>
        ))}
      </div>
      {!data.items.length && <p>No matching assignments.</p>}
      <Pager total={data.total} filter={filter} />
    </>
  );
}
export function Assignments({ reports }) {
  const { user } = useSession(),
    { id, order } = useParams(),
    navigate = useNavigate(),
    cache = useQueryClient(),
    filter = useFilters();
  const path = "/" + user.role.toLowerCase() + "/assignments";
  const [message, say] = useState(""),
    [busy, lock] = useState(false);
  async function refresh(note) {
    await cache.invalidateQueries({
      queryKey: ["private", user.id],
      predicate: (q) => q.queryKey[2]?.startsWith?.(path),
    });
    say(note);
  }
  async function send(suffix, body, method = "POST") {
    if (busy) return;
    lock(true);
    say("");
    try {
      const result = await account(path + suffix, body, method);
      await refresh(
        result.message +
          (result.submitted_at
            ? " " +
              when(result.submitted_at) +
              " · " +
              (result.late ? "Late" : "On time")
            : ""),
      );
      return result;
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  const ctx = {
    student: user.role === "STUDENT",
    faculty: user.role === "FACULTY",
    path,
    busy,
    send,
    refresh,
    navigate,
  };
  return (
    <div className="assignment-area stack">
      {(id || reports) && (
        <Link to={path} className="textlink">
          ← All assignments
        </Link>
      )}
      {message && (
        <div role="status" className="task-note task-toast">
          {message}{" "}
          <button className="textlink" onClick={() => say("")}>
            Dismiss
          </button>
        </div>
      )}
      {reports ? (
        <Submissions ctx={ctx} />
      ) : id ? (
        <Records
          path={path + "/" + id + (order ? "/submissions/" + order : "")}
        >
          {(data) =>
            order ? (
              <Review ctx={ctx} data={data} />
            ) : (
              <Detail key={id} ctx={ctx} data={data} />
            )
          }
        </Records>
      ) : (
        <Records path={path + "?" + filter.query}>
          {(data) => <Dashboard {...{ data, ctx, filter }} />}
        </Records>
      )}
    </div>
  );
}
