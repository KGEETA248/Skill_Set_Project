import { useState } from "react";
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
  Attachment,
  Attach,
  State,
  Pager,
  pathFor,
  queryString,
  ScopePicker,
  scope,
} from "./Shared";
function Editor({ options, item }) {
  const { user } = useSession(),
    go = useNavigate();
  const [audience, target] = useState(item?.audience || "ACADEMIC");
  const [value, set] = useState(
    item
      ? {
          course_id: item.course_id,
          subject_id: item.subject_id,
          batch_id: item.batch_id,
        }
      : {},
  );
  const [file, attach] = useState(
      item?.file_id ? { id: item.file_id, name: item.filename } : null,
    ),
    [pending, wait] = useState(false);
  const { send, busy, error } = useActions();
  return (
    <div className="stack card">
      <h3>{item ? "Edit draft" : "New announcement"}</h3>
      {user.role === "ADMIN" && (
        <Select
          label="Audience"
          options={["ACADEMIC", "ALL", "ADMIN", "FACULTY", "STUDENT"]}
          empty={null}
          value={audience}
          onChange={(e) => target(e.target.value)}
        />
      )}
      {audience === "ACADEMIC" && (
        <>
          <small>
            Academic announcements go to eligible Students. Choose a batch to
            restrict access.
          </small>
          <ScopePicker options={options} kind="news" value={value} set={set} />
        </>
      )}
      <Attach file={file} set={attach} pending={wait} limit={options.limit} />
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget));
          send(
            "/announcements",
            {
              action: "save",
              id: item?.id,
              revision: item?.revision,
              audience,
              ...(audience === "ACADEMIC" ? value : {}),
              ...v,
              expires: date(v.expires),
              file: file?.id || null,
            },
            (x) =>
              go(pathFor(user, "announcements") + "/" + x.id, {
                state: { message: "Draft saved." },
              }),
          );
        }}
      >
        <label>
          Title
          <input
            name="title"
            required
            minLength={2}
            maxLength={150}
            defaultValue={item?.title}
          />
        </label>
        <label>
          Description
          <textarea
            name="body"
            required
            rows={5}
            maxLength={5000}
            defaultValue={item?.body}
          />
        </label>
        <div className="admin-fields">
          <Select
            label="Priority"
            options={priorities}
            name="priority"
            empty={null}
            defaultValue={item?.priority}
          />
          <label>
            Expires · local time
            <input
              type="datetime-local"
              name="expires"
              defaultValue={local(item?.expires)}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          className="btn"
          disabled={
            pending || busy || (audience === "ACADEMIC" && !value.course_id)
          }
        >
          Save draft
        </button>
      </form>
    </div>
  );
}
function Article({ item: a, options, detail }) {
  const { user } = useSession(),
    { send, error, busy } = useActions();
  function act(action, publish_at) {
    send("/announcements", {
      id: a.id,
      revision: a.revision,
      action,
      publish_at,
    });
  }
  return (
    <article
      className={
        "card stack " +
        (a.priority === "NORMAL" ? "" : "border-l-4 border-amber-500")
      }
    >
      <div>
        <span className="status-tag" data-status={a.status}>
          {a.expired ? "EXPIRED" : a.status}
        </span>{" "}
        {a.priority} · {scope(a) || a.audience}{" "}
        {a.readable && !a.seen && "· Unread"}
      </div>
      <h3>{a.title}</h3>
      <small>
        {a.author} · Publication {when(a.publish_at)} · Expires{" "}
        {when(a.expires)}
      </small>
      {!detail ? (
        <Link
          className="textlink"
          to={pathFor(user, "announcements") + "/" + a.id}
        >
          View announcement →
        </Link>
      ) : (
        <>
          <p className="whitespace-pre-wrap">{a.body}</p>
          {!a.expired && a.status !== "ARCHIVED" && <Attachment item={a} />}
          {a.readable &&
            (a.seen ? (
              <small>Read {when(a.seen)}</small>
            ) : (
              <button
                className="textlink"
                disabled={busy}
                onClick={() => act("read")}
              >
                Mark read
              </button>
            ))}
          {a.editable && (
            <>
              <small>
                {a.stats.recipients} recipient records · {a.stats.readers}{" "}
                marked read
              </small>
              {a.status === "DRAFT" && (
                <>
                  <details>
                    <summary>Edit saved draft</summary>
                    <Editor key={a.revision} options={options} item={a} />
                  </details>
                  <button
                    className="btn"
                    disabled={busy || a.expired}
                    onClick={() => act("publish")}
                  >
                    Publish saved draft now
                  </button>
                  <form
                    className="admin-fields"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act(
                        "schedule",
                        date(new FormData(e.currentTarget).get("time")),
                      );
                    }}
                  >
                    <label>
                      Publish at · local time
                      <input required type="datetime-local" name="time" />
                    </label>
                    <button className="btn" disabled={busy}>
                      Schedule saved draft
                    </button>
                  </form>
                </>
              )}
              {["SCHEDULED", "PUBLISHED"].includes(a.status) && (
                <button disabled={busy} onClick={() => act("unpublish")}>
                  Return to draft
                </button>
              )}
              {a.status !== "ARCHIVED" && (
                <button disabled={busy} onClick={() => act("archive")}>
                  Archive
                </button>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </article>
  );
}
export default function News({ options, id }) {
  const { user } = useSession();
  const [page, turn] = useState(0),
    [filter, set] = useState({});
  const query = useFeed(
    "/announcements" + queryString({ id, page, ...filter }),
    30000,
  );
  const { data } = query;
  return (
    <>
      {id ? (
        <Link className="textlink" to={pathFor(user, "announcements")}>
          ← All announcements
        </Link>
      ) : (
        <>
          {user.role !== "STUDENT" && (
            <details>
              <summary>Create announcement</summary>
              <Editor options={options} />
            </details>
          )}
          <Filters
            values={filter}
            fields={{
              priority: priorities,
              ...(user.role !== "STUDENT"
                ? { status: ["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED"] }
                : {}),
            }}
            update={(v) => {
              turn(0);
              set(v);
            }}
          />
        </>
      )}
      {query.isError || !data ? (
        <State query={query} />
      ) : (
        <>
          {!data.items.length && <p>No available announcements.</p>}
          {data.items.map((a) => (
            <Article key={a.id} item={a} detail={!!id} options={options} />
          ))}
          <Pager page={page} set={turn} more={data.more} />
        </>
      )}
    </>
  );
}
