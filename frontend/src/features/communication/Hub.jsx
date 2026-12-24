import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSession } from "../../context/Session";
import { Notice, useFeed, useActions } from "./Bell";
import { Filters, Pager, State, queryString } from "./Shared";
import Threads from "./Threads";
import News from "./News";
function Inbox() {
  const [page, turn] = useState(0),
    [filter, set] = useState({});
  const query = useFeed(
    "/notifications" + queryString({ ...filter, page }),
    30000,
  );
  const { data } = query,
    { send, error, busy } = useActions();
  if (query.isError || !data) return <State query={query} />;
  return (
    <>
      <div className="row">
        <strong>{data.total} unread</strong>
        <button
          className="textlink"
          disabled={busy}
          onClick={() => send("/notifications", { action: "all" })}
        >
          Mark all read
        </button>
      </div>
      <details>
        <summary>Notification preferences</summary>
        <div className="stack">
          <small>
            Changes apply to future alerts. Account security, payment and
            required enrollment updates stay enabled. Optional emails start off.
            Only important announcements qualify for email.
          </small>
          {data.configurable.map((category) => {
            const v = data.settings.find((x) => x.category === category) || {
              app: true,
              email: false,
            };
            function update(field) {
              send("/notifications", {
                ...v,
                category,
                action: "preferences",
                [field]: !v[field],
              });
            }
            return (
              <div key={category} className="row flex-wrap">
                <b>{category}</b>
                {["app", "email"].map((key) => (
                  <label key={key} className="consent">
                    <input
                      type="checkbox"
                      checked={v[key]}
                      disabled={
                        busy ||
                        (key === "app" &&
                          ["ENROLLMENT", "BATCH"].includes(category))
                      }
                      onChange={() => update(key)}
                    />
                    {key === "app" ? "In app" : "Email"}
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      <Filters
        search={false}
        values={filter}
        update={(v) => {
          set(v);
          turn(0);
        }}
        fields={{ category: data.channels, status: ["read", "unread"] }}
      />
      <div className="card">
        {data.items.length
          ? data.items.map((n) => <Notice key={n.id} item={n} />)
          : "No matching updates."}
      </div>
      <Pager page={page} more={data.more} set={turn} />
    </>
  );
}
function download(rows, type) {
  const field = (v) => {
    let s = String(v ?? "").replace(/[\r\n\t]/g, " ");
    if (/^[\s\p{Cc}]*[=+@-]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const csv = [Object.keys(rows[0]), ...rows.map((row) => Object.values(row))]
    .map((row) => row.map(field).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = type + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Reports({ overview }) {
  const [page, turn] = useState(0),
    [filter, set] = useState({}),
    [type, select] = useState("Activity");
  const query = useFeed("/reports" + queryString({ type, ...filter, page }));
  const { data } = query,
    { send, error, busy } = useActions();
  if (query.isError || !data) return <State query={query} />;
  const columns = Object.keys(data.items[0] || {});
  return (
    <>
      {overview && (
        <div className="metrics">
          {data.items.map((x) => (
            <div key={x.kind} className="card">
              {x.kind}
              <strong>{x.messages}</strong>messages in {x.conversations}{" "}
              conversations
            </div>
          ))}
        </div>
      )}
      <nav aria-label="Reports" className="flex gap-4 flex-wrap">
        {data.names.map((name) => (
          <button
            className={type === name ? "status-tag" : "textlink"}
            aria-pressed={name === type}
            key={name}
            onClick={() => {
              select(name);
              turn(0);
              set({});
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <h2>{type}</h2>
      <Filters
        key={type}
        dates
        values={filter}
        update={(v) => {
          set(v);
          turn(0);
        }}
      />
      {error && <p role="alert">{error}</p>}
      {!data.items.length ? (
        <p>No matching records.</p>
      ) : (
        <>
          <div className="admin-table">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c.replaceAll("_", " ")}</th>
                  ))}
                  {type === "Reports" && <th>Review</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((row, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td className="break-all" key={c} data-label={c}>
                        {c === "discussion" && row[c] ? (
                          <Link
                            className="textlink"
                            to={"/admin/doubts/" + row[c]}
                          >
                            Review discussion
                          </Link>
                        ) : (
                          String(row[c] ?? "—")
                        )}
                      </td>
                    ))}
                    {type === "Reports" && (
                      <td data-label="Review">
                        {row.reviewed ? (
                          "Reviewed"
                        ) : (
                          <button
                            className="textlink"
                            disabled={busy}
                            onClick={() =>
                              send("/reports", {
                                post: row.post,
                                reporter: row.reporter,
                              })
                            }
                          >
                            Acknowledge
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            onClick={() => download(data.items, type)}
            className="textlink"
          >
            Export current page · CSV
          </button>
        </>
      )}
      <Pager page={page} more={data.more} set={turn} />
    </>
  );
}
function Scoped({ kind, id }) {
  const query = useFeed("/options");
  if (query.isError || !query.data) return <State query={query} />;
  return kind === "announcements" ? (
    <News id={id} options={query.data} />
  ) : (
    <Threads kind={kind} id={id} options={query.data} />
  );
}
export default function Hub({ kind }) {
  const { id } = useParams(),
    { user } = useSession();
  const admin = user.role === "ADMIN";
  const title = {
    notifications: "Notification centre",
    communication: "Communication overview",
    "communication-reports": "Communication reports",
    chat: "Messages",
    announcements: "Announcements",
    support: admin ? "Support tickets" : "Help and support",
    doubts: admin
      ? "Doubt management"
      : user.role === "STUDENT"
        ? "My doubts"
        : "Student doubts",
  }[kind];
  return (
    <div className="stack min-w-0 [overflow-wrap:anywhere]">
      <h1>{title}</h1>
      {kind === "notifications" ? (
        <Inbox />
      ) : kind.startsWith("communication") ? (
        <Reports overview={kind === "communication"} />
      ) : (
        <Scoped key={id || kind} kind={kind} id={id} />
      )}
    </div>
  );
}
