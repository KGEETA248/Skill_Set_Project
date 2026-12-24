import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
const path = "/me/awards",
  base = (import.meta.env.VITE_API_BASE_URL || "/api/v1") + path;
const date = (d) => (d ? new Date(d).toLocaleString() : "—");
const form = (e) => Object.fromEntries(new FormData(e.currentTarget));
function useRecords(url = path) {
  const { user } = useSession();
  return useQuery({
    queryKey: ["private", user.id, url],
    queryFn: () => account(url),
    refetchInterval: url === path ? 30000 : false,
    staleTime: 8000,
  });
}
function Action({ children, body, disabled }) {
  const client = useQueryClient(),
    [pending, set] = useState(false),
    [msg, say] = useState("");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending) return;
        const data = form(e);
        set(true);
        say("");
        try {
          const result = await account(path, { ...data, ...body });
          say(result.message);
          await client.invalidateQueries({ queryKey: ["private"] });
        } catch (error) {
          say(error.message);
        } finally {
          set(false);
        }
      }}
    >
      {children}
      <button className="btn" disabled={disabled || pending}>
        {pending
          ? "Saving…"
          : {
              recalculate: "Recalculate eligibility",
              template: "Save new version",
              retry: "Retry PDF",
              correct: "Authorize replacement",
              revoke: "Revoke certificate",
              criteria: "Save requirements",
            }[body.action]}
      </button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
export function Criteria({ id }) {
  const q = useRecords(path + "/criteria/" + id);
  if (!q.data) return <p>{q.error?.message || "Loading requirements…"}</p>;
  const { history, activities } = q.data,
    r = history[0];
  if (!r)
    return <p>Set counts in Edit course before configuring activities.</p>;
  return (
    <details>
      <summary>Required activities and version history</summary>
      <Rules key={r.version} id={id} r={r} items={activities} />
      {history.map((v) => (
        <p key={v.version}>
          v{v.version} · {date(v.created_at)} · {v.lessons} lessons ·{" "}
          {v.assignments} assignments · {v.exams} assessments · {v.passing}%
          minimum · {v.requirements.progress || 0}% lecture coverage ·{" "}
          {v.requirements.mandatory?.length || 0} mandatory
        </p>
      ))}
    </details>
  );
}
function Rules({ r, items, id }) {
  const [progress, set] = useState(r.requirements.progress || 0),
    [mandatory, pick] = useState(r.requirements.mandatory || []);
  const options = items.filter((i) => !i.batch_id);
  return (
    <Action
      body={{ action: "criteria", id, version: r.version, progress, mandatory }}
    >
      <p>
        Edit the three minimum counts and pass percentage in Edit course.
        Mandatory items must be available across batches. Select all required
        work in a subject or topic individually.
      </p>
      <label>
        Minimum completed lecture percentage
        <input
          type="number"
          required
          min="0"
          max="100"
          value={progress}
          onChange={(e) => set(Number(e.target.value))}
        />
      </label>
      {[
        ...options,
        ...mandatory
          .filter((k) => !options.some((x) => x.id === k))
          .map((id) => ({ id, title: "Unavailable · remove to continue" })),
      ].map((x) => (
        <label className="consent" key={x.id}>
          <input
            type="checkbox"
            checked={mandatory.includes(x.id)}
            onChange={(e) =>
              pick(
                e.target.checked
                  ? [...mandatory, x.id]
                  : mandatory.filter((k) => k !== x.id),
              )
            }
          />
          {x.kind} · {x.title}
        </label>
      ))}
      <p className="feedback">
        Preview · {mandatory.length} specific activities and {progress}% of
        accessible lectures, plus existing count and grade rules. Eligible
        students automatically receive Development certificates.
      </p>
    </Action>
  );
}
function Checklist({ r }) {
  return (
    <div className="stack">
      <div>
        <span className="status-tag">{r.state}</span> ·{" "}
        {r.certs[0]?.status ||
          (r.eligible
            ? "Certificate eligible"
            : "Certificate requirements pending")}
      </div>
      {r.earned && (
        <p>
          Completed {date(r.earned)} under v{r.earnedVersion}
        </p>
      )}
      {r.review && (
        <p role="status">
          Review current eligibility. Earned history retained.
        </p>
      )}
      <details>
        <summary>
          Completion requirements ·{" "}
          {r.version ? "v" + r.version : "Unconfigured"}
        </summary>
        <p>
          Current pass minimum {r.passing ?? "—"}% · Evaluated{" "}
          {date(r.evaluated)}
        </p>
        {r.conditions.map((c) => (
          <p key={c.label}>
            {c.met ? "✓ Met" : "○ Outstanding"} · {c.label}
          </p>
        ))}
        {r.items.map((i) => (
          <p key={i.id}>
            {i.required && "Required · "}
            {i.kind} · {i.title} ·{" "}
            {i.met
              ? "Qualifies"
              : i.revisionRequested
                ? "Revision requested"
                : i.submitted && i.score === null
                  ? "Awaiting evaluation"
                  : "Incomplete"}{" "}
            {i.score != null && i.score + " / " + i.maximum}{" "}
            {i.pass != null && " · Paper minimum " + i.pass}
          </p>
        ))}
      </details>
    </div>
  );
}
export function Progress({ id }) {
  const q = useRecords(),
    r = q.data?.records.find((x) => x.id === id);
  return r ? (
    <Checklist r={r} />
  ) : (
    <small>{q.error?.message || "Checking completion…"}</small>
  );
}
function Template({ templates }) {
  const { version, settings: s } = templates[0];
  const [logo, set] = useState(s.logo);
  return (
    <details className="card">
      <summary>Certificate template · v{version}</summary>
      <Action body={{ action: "template", logo }}>
        {["heading", "wording", "signer", "designation", "color"].map((k) => (
          <label key={k}>
            {k}{" "}
            <input
              name={k}
              type={k === "color" ? "color" : "text"}
              maxLength={120}
              required={["wording", "heading"].includes(k)}
              defaultValue={s[k]}
            />
          </label>
        ))}
        <label className="consent">
          <input
            type="checkbox"
            checked={logo}
            onChange={(e) => set(e.target.checked)}
          />
          Show Skill Set mark
        </label>
        <small>
          Leave signatory fields empty unless expressly approved. Changes apply
          to future issues.
        </small>
      </Action>
      <a
        className="textlink"
        href={base + "/preview"}
        target="_blank"
        rel="noreferrer"
      >
        Preview saved template PDF
      </a>
    </details>
  );
}
function Certificate({ c, admin }) {
  const valid = c.status === "VALID";
  return (
    <article className="card stack break-words">
      <strong>
        {c.course} · {c.name}
      </strong>
      <p>
        {c.number} · {c.status} {c.previous && " · Reissue"}
      </p>
      <small>
        Issued {date(c.issued)} · Template v{c.template}
      </small>
      {c.issued && (
        <div className="flex flex-wrap gap-5">
          {(admin || valid) && (
            <>
              <a
                className="textlink"
                target="_blank"
                rel="noreferrer"
                href={base + "/file/" + c.id}
              >
                Preview
              </a>
              <a
                className="textlink"
                href={base + "/file/" + c.id + "?download=1"}
              >
                Download PDF
              </a>
            </>
          )}
          <Link className="textlink" to={"/verify-certificate#" + c.token}>
            Verify
          </Link>
        </div>
      )}
      {admin && (
        <>
          <details>
            <summary>
              History · {c.attempts} attempts · {c.views} verification requests
            </summary>
            <p>Last verification {date(c.lastCheck)}</p>
            {c.events?.map((e, i) => (
              <p key={i}>
                {date(e.at)} · {e.action} · {e.actor || "System"} {e.reason}
              </p>
            ))}
          </details>
          {c.status === "FAILED" && (
            <Action body={{ id: c.id, action: "retry" }} />
          )}
          {valid &&
            ["correct", "revoke"].map((action) => (
              <details key={action}>
                <summary>
                  {action === "correct"
                    ? "Correct approved name and reissue"
                    : "Revoke certificate"}
                </summary>
                <Action body={{ action, id: c.id, confirm: true }}>
                  {action === "correct" && (
                    <label>
                      Approved corrected name
                      <input required maxLength={120} name="name" />
                    </label>
                  )}
                  <label>
                    Reason
                    <input
                      name="reason"
                      required
                      minLength={5}
                      maxLength={120}
                    />
                  </label>
                  <label className="consent">
                    <input type="checkbox" required />I authorize this{" "}
                    {action === "correct" ? "replacement" : "revocation"} of{" "}
                    {c.number}
                  </label>
                </Action>
              </details>
            ))}
        </>
      )}
    </article>
  );
}
function csv(rows) {
  const cells = [
    [
      "Student",
      "Course",
      "Batch",
      "State",
      "Eligible",
      "Outstanding",
      "Certificates",
    ],
    ...rows.map((x) => [
      x.name,
      x.course,
      x.batch,
      x.state,
      x.eligible,
      x.conditions
        .filter((t) => !t.met)
        .map((t) => t.label)
        .join(" / "),
      x.certs.map((c) => [c.number, c.status].join(" ")).join(" / "),
    ]),
  ];
  const value = cells
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? "").replace(/[\r\n\t]/g, " ");
          return (
            '"' +
            (/^[\s\p{Cc}]*[=+@-]/u.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.download = "completion.csv";
  a.href = URL.createObjectURL(new Blob([value], { type: "text/csv" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Stats({ rows }) {
  const certs = rows.flatMap((r) => r.certs);
  const values = {
    "Unique students": new Set(rows.map((r) => r.user_id || r.id)).size,
    Enrollments: rows.length,
    Learning: rows.filter((r) => !r.earned && r.current_access).length,
    "Awaiting evaluation": rows.filter((r) => r.state === "Awaiting evaluation")
      .length,
    Completed: rows.filter((r) => r.earned).length,
    Eligible: rows.filter((r) => r.eligible).length,
    Review: rows.filter((r) => r.review).length,
    Reissued: certs.filter((c) => c.previous && c.issued).length,
  };
  for (const status of ["VALID", "PENDING", "FAILED", "REPLACED", "REVOKED"])
    values[status] = certs.filter((c) => c.status === status).length;
  return (
    <>
      <div className="metrics">
        {Object.entries(values).map(([k, n]) => (
          <div className="card" key={k}>
            {k}
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>Completion rates and recent activity</summary>
        {["course", "batch"].map((field) =>
          [
            ...new Set(
              rows.map((x) =>
                field === "course"
                  ? x.course
                  : x.course + " / " + (x.batch || "Unallocated"),
              ),
            ),
          ].map((label) => {
            const group = rows.filter(
              (x) =>
                (field === "course"
                  ? x.course
                  : x.course + " / " + (x.batch || "Unallocated")) === label,
            );
            return (
              <p key={label}>
                {label} ·{" "}
                {Math.round(
                  (group.filter((x) => x.earned).length / group.length) * 100,
                )}
                % of {group.length} enrollments completed
              </p>
            );
          }),
        )}
        {rows
          .filter((x) => x.earned)
          .slice(0, 5)
          .map((x) => (
            <p key={x.id}>
              {x.course} completed {date(x.earned)}
            </p>
          ))}
        {certs
          .filter((c) => c.issued)
          .sort((a, b) => b.issued.localeCompare(a.issued))
          .slice(0, 5)
          .map((c, i) => (
            <p key={i}>
              Issued {c.number} · {date(c.issued)}
            </p>
          ))}
      </details>
    </>
  );
}
export default function Awards() {
  const { user } = useSession(),
    query = useRecords(),
    [filter, set] = useState({}),
    [page, turn] = useState(0);
  const admin = user.role === "ADMIN",
    student = user.role === "STUDENT";
  if (query.isError || !query.data)
    return (
      <p>
        {query.error?.message || "Loading completion…"}{" "}
        <button onClick={() => query.refetch()}>Refresh</button>
      </p>
    );
  const { records, templates, assignments } = query.data;
  const rows = records.filter(
    (x) =>
      (!filter.course || x.course_id === filter.course) &&
      (!filter.batch || x.batch_id === filter.batch) &&
      (!filter.status || x.certs.some((c) => c.status === filter.status)) &&
      [x.name, x.course, ...x.certs.map((c) => c.number)]
        .join(" ")
        .toLowerCase()
        .includes(filter.search?.toLowerCase() || ""),
  );
  return (
    <>
      <h1>{student ? "My Certificates" : "Course completion"}</h1>
      <p className="feedback">
        DEVELOPMENT — TEST CERTIFICATE · No production academic value.
      </p>
      {admin && <Template templates={templates} />}
      {assignments.map((x, i) => (
        <small key={i}>
          {x.title} · {x.subject || "All subjects"} · {x.batch || "All batches"}
        </small>
      ))}
      {!student && (
        <>
          <form
            className="admin-fields"
            onSubmit={(e) => {
              e.preventDefault();
              set(form(e));
              turn(0);
            }}
          >
            <label>
              Search
              <input name="search" placeholder="Name, course or number" />
            </label>
            {["course", "batch"].map((k) => (
              <label key={k}>
                {k}
                <select name={k}>
                  <option value="">All</option>
                  {[
                    ...new Map(
                      records
                        .filter((x) => x[k])
                        .map((x) => [x[k + "_id"], x[k]]),
                    ).entries(),
                  ].map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Certificate status
              <select name="status">
                <option value="">All</option>
                {["PENDING", "FAILED", "VALID", "REPLACED", "REVOKED"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
            <button className="btn">Apply filters</button>
          </form>
          <Stats rows={rows} />
          <button className="textlink" onClick={() => csv(rows)}>
            Export filtered CSV
          </button>
        </>
      )}
      {student && (
        <Link to="/student/support" className="textlink">
          Report incorrect information through support
        </Link>
      )}
      {!rows.length && <p>No matching enrollments or certificates.</p>}
      {rows.slice(page * 10, page * 10 + 10).map((r) => (
        <section key={r.id} className="card stack break-words">
          <h2>{r.course}</h2>
          <p>
            {r.name} · {r.batch || "Batch pending"}
          </p>
          <Checklist r={r} />
          {admin && <Action body={{ action: "recalculate", id: r.id }} />}
          {!r.certs.length && <small>No certificate yet.</small>}
          {user.role !== "FACULTY" &&
            r.certs.map((c) => <Certificate key={c.id} c={c} admin={admin} />)}
        </section>
      ))}
      <div className="row">
        <button disabled={!page} onClick={() => turn(page - 1)}>
          Previous
        </button>
        <button onClick={() => query.refetch()}>Refresh</button>
        <button
          disabled={(page + 1) * 10 >= rows.length}
          onClick={() => turn(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
export function Verify() {
  const [code, set] = useState(location.hash.slice(1));
  const q = useQuery({
    queryKey: ["verify", code],
    queryFn: () =>
      account("/public/verify-certificate?code=" + encodeURIComponent(code)),
    enabled: !!code,
    retry: false,
    gcTime: 0,
  });
  return (
    <main className="wrap section stack">
      <Link to="/">Skill Set</Link>
      <h1>Verify a certificate</h1>
      <p className="feedback">DEVELOPMENT — TEST CERTIFICATE</p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const v = form(e).code.trim();
          if (code === v) q.refetch();
          else set(v);
        }}
      >
        <label>
          Certificate number or verification identifier
          <input required maxLength={60} name="code" defaultValue={code} />
        </label>
        <button disabled={q.isFetching} className="btn">
          Verify
        </button>
      </form>
      <section aria-live="polite">
        {q.isFetching
          ? "Checking…"
          : q.error
            ? q.error.message
            : q.data && (
                <div className="card stack">
                  <h2>{q.data.status}</h2>
                  {q.data.number ? (
                    <>
                      <strong>{q.data.course}</strong>
                      <p>
                        {q.data.issuer} · {q.data.number} · Issued{" "}
                        {date(q.data.issued)}
                      </p>
                    </>
                  ) : (
                    "No matching issued test certificate."
                  )}
                </div>
              )}
      </section>
    </main>
  );
}
