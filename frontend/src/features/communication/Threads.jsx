import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../../context/Session";
import { when } from "../learning/Files";
import { useActions, useFeed } from "./Bell";
import {
  date,
  local,
  priorities,
  Filters,
  Select,
  distinct,
  Attachment,
  Attach,
  Header,
  State,
  Pager,
  pathFor,
  queryString,
  ScopePicker,
  scope,
} from "./Shared";
function Composer({ kind, options, t }) {
  const [fields, set] = useState({}),
    [file, attach] = useState(null),
    [pending, wait] = useState(false),
    [key, reset] = useState(0);
  const [body, write] = useState(""),
    [request, renew] = useState(() => crypto.randomUUID()),
    [note, say] = useState("");
  const { user } = useSession(),
    { send, busy, error } = useActions(),
    go = useNavigate();
  const chat = kind === "chat",
    support = kind === "support",
    contact = !t && chat,
    admin = user.role === "ADMIN";
  const path = "/threads/" + kind;
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    send(
      path + (t ? "/" + t.id : ""),
      {
        visibility: "PRIVATE",
        ...fields,
        ...data,
        body,
        file: file?.id,
        request_id: request,
        action: data.action || "reply",
      },
      (result) => {
        if (!t)
          return go(pathFor(user, kind) + "/" + result.id, {
            state: {
              message: chat
                ? "Conversation opened."
                : support
                  ? "Support ticket submitted."
                  : "Doubt submitted.",
            },
          });
        renew(crypto.randomUUID());
        write("");
        attach(null);
        reset(key + 1);
        say(data.action === "note" ? "Internal note added." : "Reply saved.");
      },
    );
  }
  return (
    <section className="card stack">
      {!t && (
        <h3>
          {support
            ? "New support ticket"
            : chat
              ? "Start a private conversation"
              : "Ask a question"}
        </h3>
      )}
      {support && (
        <small>
          Keep passwords, keys, bank details and card numbers out of tickets and
          attachments.
        </small>
      )}
      {!t && !support && (
        <ScopePicker options={options} value={fields} set={set} kind={kind} />
      )}
      {!contact && (
        <Attach
          key={key}
          limit={options.limit}
          pending={wait}
          file={file}
          set={attach}
        />
      )}
      <form onSubmit={submit} className="stack" key={"form" + key}>
        {!t && support && (
          <>
            <Select
              label="Category"
              options={options.categories}
              name="category"
              required
              empty="Select category"
            />
            <Select
              label="Related course"
              options={distinct(options.scopes, "course")}
              value={fields.course_id || ""}
              empty="Optional"
              onChange={(e) => set({ course_id: e.target.value || null })}
            />
            {options.orders.length > 0 && (
              <Select
                label="Related Test Mode transaction"
                options={options.orders
                  .filter(
                    (x) =>
                      !fields.course_id || x.course_id === fields.course_id,
                  )
                  .map((x) => ({
                    id: x.id,
                    name: x.title + " · " + x.payment_id,
                  }))}
                value={fields.order_id || ""}
                empty="Optional"
                onChange={(e) =>
                  set({ ...fields, order_id: e.target.value || null })
                }
              />
            )}
          </>
        )}
        {!t && !chat && (
          <label>
            Title
            <input name="title" required minLength={2} maxLength={150} />
          </label>
        )}
        {admin && support && (
          <Select
            label="Send as"
            options={[
              { id: "reply", name: "Reply to requester" },
              { id: "note", name: "Internal Admin note" },
            ]}
            name="action"
            empty={null}
          />
        )}
        {!contact && (
          <label>
            {t ? "Message" : "Description"}
            <textarea
              value={body}
              onChange={(e) => {
                write(e.target.value);
                say("");
              }}
              rows={4}
              required
              maxLength={5000}
            />
          </label>
        )}
        <button
          className="btn"
          disabled={
            busy ||
            pending ||
            (!t && !support && !fields.subject_id) ||
            (contact && !fields.faculty_id) ||
            (!contact && !body.trim())
          }
        >
          {busy
            ? "Saving…"
            : error
              ? "Retry"
              : contact
                ? "Open chat"
                : t
                  ? "Send"
                  : support
                    ? "Submit ticket"
                    : "Submit doubt"}
        </button>
        {error && <p role="alert">{error}</p>}
        {note && <p role="status">{note}</p>}
      </form>
    </section>
  );
}
function Thread({ kind, id, options }) {
  const { user } = useSession(),
    admin = user.role === "ADMIN",
    chat = kind === "chat",
    support = kind === "support";
  const [pages, set] = useState([]),
    [feedback, say] = useState("");
  const path = "/threads/" + kind + "/" + id,
    before = pages.at(-1);
  const query = useFeed(
    path + queryString({ before }),
    !before && chat ? 15000 : !before ? 45000 : false,
  );
  const { send, error, busy } = useActions(),
    { send: read, error: readError } = useActions();
  const data = query.data,
    latest = data?.posts.at(-1)?.id,
    ack = useRef(null);
  useEffect(() => {
    if (!chat || !latest || before || !data.t.unread || query.isError) return;
    function mark() {
      if (document.hidden || ack.current === latest) return;
      ack.current = latest;
      read(path, { action: "read", post: latest });
    }
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [chat, latest, before, data, read, path, query.isError]);
  const back = (
    <Link className="textlink" to={pathFor(user, kind)}>
      ← Back to {kind}
    </Link>
  );
  if (!data || query.isError)
    return (
      <>
        {back}
        <State query={query} />
      </>
    );
  const { t, posts, history, actions } = data;
  function act(value) {
    send(path, value, () =>
      say(value.action === "report" ? "Report submitted." : "Saved."),
    );
  }
  return (
    <>
      {back}
      <section className="card stack">
        <Header item={t} />
        <small>Created {when(t.created_at)}</small>
        {support && (
          <>
            <p>
              Assigned to {t.assignee || "the support team"} · Target{" "}
              {when(t.due_at)} {t.payment_id && " · Test Mode " + t.payment_id}
            </p>
            {admin && t.status !== "CLOSED" && (
              <form
                className="admin-fields"
                key={t.updated_at}
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = Object.fromEntries(new FormData(e.currentTarget));
                  act({
                    action: "manage",
                    priority: d.priority,
                    admin_id: d.admin_id || null,
                    due_at: date(d.due_at),
                  });
                }}
              >
                <Select
                  label="Assign Admin"
                  name="admin_id"
                  defaultValue={t.admin_id || ""}
                  options={options.admins.map((x) => ({
                    id: x.id,
                    name: x.full_name,
                  }))}
                  empty="Unassigned"
                />
                <Select
                  label="Priority"
                  name="priority"
                  defaultValue={t.priority}
                  options={priorities}
                  empty={null}
                />
                <label>
                  Response target
                  <input
                    type="datetime-local"
                    name="due_at"
                    defaultValue={local(t.due_at)}
                  />
                </label>
                <button className="btn" disabled={busy}>
                  Update ticket
                </button>
              </form>
            )}
          </>
        )}
        {!chat && (
          <details>
            <summary>Status history</summary>
            {history.map((h, i) => (
              <p key={i}>
                {when(h.at)} · {h.full_name} · {h.action}
              </p>
            ))}
          </details>
        )}
        <div className="flex flex-wrap gap-3">
          {actions.map((x) => (
            <button
              className="textlink"
              key={x}
              disabled={busy}
              onClick={() => act({ action: "status", status: x })}
            >
              Set {x.replaceAll("_", " ")}
            </button>
          ))}
        </div>
      </section>
      {readError && (
        <button
          className="textlink"
          onClick={() => read(path, { action: "read", post: latest })}
        >
          Retry read acknowledgement
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {feedback && (
        <p className="feedback" role="status">
          {feedback}
        </p>
      )}
      {data.more && (
        <button
          className="textlink"
          onClick={() => set([...pages, posts[0].id])}
        >
          ← Older messages
        </button>
      )}
      <section aria-label="Conversation" className="stack">
        {!posts.length && <p>Write the first message below.</p>}
        {posts.map((p) => (
          <article
            key={p.id}
            className={
              "rounded-2xl p-4 shadow-sm max-w-[95%] " +
              (p.internal
                ? "bg-amber-50"
                : p.sender === user.id
                  ? "ml-auto bg-emerald-50"
                  : "mr-auto bg-white")
            }
          >
            <strong>
              {p.internal && "Internal note · "}
              {p.full_name}
            </strong>{" "}
            <small>
              {p.role} · {when(p.at)}{" "}
              {chat && p.seen && p.sender === user.id && " · Read"}
            </small>
            <p className="whitespace-pre-wrap my-3">
              {p.hidden ? "Hidden by moderator" : p.body}
            </p>
            <Attachment item={p} />
            {!support &&
              !p.hidden &&
              (admin ? (
                <button
                  className="textlink"
                  disabled={busy}
                  onClick={() => act({ action: "hide", post: p.id })}
                >
                  Hide post
                </button>
              ) : (
                p.sender !== user.id && (
                  <details>
                    <summary>Report message</summary>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        act({
                          action: "report",
                          post: p.id,
                          reason: new FormData(e.currentTarget).get("reason"),
                        });
                      }}
                    >
                      <Select
                        label="Reason"
                        name="reason"
                        empty={null}
                        options={[
                          "Spam",
                          "Harassment",
                          "Unsafe content",
                          "Other",
                        ]}
                      />
                      <button disabled={busy}>Send report</button>
                    </form>
                  </details>
                )
              ))}
          </article>
        ))}
      </section>
      {before && (
        <button onClick={() => set(pages.slice(0, -1))}>
          Newer messages →
        </button>
      )}
      <div hidden={!!before}>
        {!["CLOSED", "RESOLVED"].includes(t.status) && (!admin || support) && (
          <Composer options={options} t={t} kind={kind} />
        )}
      </div>
    </>
  );
}
const statuses = {
  support: [
    "OPEN",
    "IN_PROGRESS",
    "WAITING_FOR_USER",
    "RESOLVED",
    "CLOSED",
    "REOPENED",
  ],
  doubts: [
    "OPEN",
    "AWAITING_RESPONSE",
    "ANSWERED",
    "RESOLVED",
    "CLOSED",
    "REOPENED",
    "UNANSWERED",
  ],
};
function Index({ options, kind }) {
  const { user } = useSession(),
    admin = user.role === "ADMIN",
    student = user.role === "STUDENT",
    support = kind === "support",
    chat = kind === "chat";
  const [filter, set] = useState(
      kind === "doubts" && student ? { mine: "yes" } : {},
    ),
    [page, turn] = useState(0);
  const query = useFeed(
    "/threads/" + kind + queryString({ ...filter, page }),
    chat ? 30000 : 60000,
  );
  const { data } = query;
  const fields = chat
    ? {}
    : support
      ? {
          status: statuses.support,
          category: options.categories,
          priority: priorities,
          ...(admin ? { role: ["STUDENT", "FACULTY"] } : {}),
        }
      : {
          status: statuses.doubts,
          course: distinct(options.scopes, "course"),
          subject: distinct(options.scopes, "subject"),
          batch: distinct(options.scopes, "batch"),
          ...(admin ? { teacher: options.teachers } : {}),
          ...(student ? { mine: [{ id: "yes", name: "Only my doubts" }] } : {}),
        };
  return (
    <>
      {!admin && (support || student) && (
        <details>
          <summary>
            {support
              ? "Create support ticket"
              : chat
                ? "Message Faculty"
                : "Raise a doubt"}
          </summary>
          <Composer kind={kind} options={options} />
        </details>
      )}
      {kind === "doubts" && user.role === "FACULTY" && (
        <details>
          <summary>Assigned courses and subjects</summary>
          {options.scopes.map((x, i) => (
            <p key={i}>{scope(x)}</p>
          ))}
        </details>
      )}
      <Filters
        fields={fields}
        values={filter}
        update={(v) => {
          set(v);
          turn(0);
        }}
      />
      {!data || query.isError ? (
        <State query={query} />
      ) : (
        <>
          {!chat && (
            <div className="metrics">
              <div className="card">
                Matching records
                <strong>{data.stats.reduce((s, x) => s + x.total, 0)}</strong>
              </div>
              {!support && (
                <div className="card">
                  Unanswered
                  <strong>
                    {data.stats
                      .filter((x) => data.waiting.includes(x.status))
                      .reduce((s, x) => s + x.total, 0)}
                  </strong>
                </div>
              )}
              {statuses[kind]
                .filter((x) => x !== "UNANSWERED")
                .map((x) => {
                  const row = data.stats.find((r) => r.status === x);
                  return (
                    <div className="card" key={x}>
                      {x.replaceAll("_", " ")}
                      <strong>{row?.total || 0}</strong>
                      {support && Number(row?.overdue) > 0 && (
                        <small>{row.overdue} overdue · </small>
                      )}
                      {row?.minutes && (
                        <small>Avg first reply {row.minutes} min</small>
                      )}{" "}
                      {row?.resolution && (
                        <small>Avg resolution {row.resolution} min</small>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
          {!data.items.length && (
            <p>No matching {kind === "chat" ? "conversations" : kind} yet.</p>
          )}
          {data.items.map((x) => (
            <Link
              className="card stack"
              key={x.id}
              to={pathFor(user, kind) + "/" + x.id}
            >
              <Header item={x} />
              <p>{x.preview}</p>
              <span className="textlink">Open →</span>
            </Link>
          ))}
          <Pager page={page} more={data.more} set={turn} />
        </>
      )}
    </>
  );
}
export default function Threads({ kind, id, options }) {
  return id ? (
    <Thread key={id} id={id} kind={kind} options={options} />
  ) : (
    <Index kind={kind} options={options} />
  );
}
