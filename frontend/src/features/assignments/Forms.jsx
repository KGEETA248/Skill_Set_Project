import { useState } from "react";
import { base, bytes, Upload, when } from "../learning/Files";

const formats = ["text", "pdf", "docx", "pptx", "txt", "jpg", "png"];
const pathKey = (p) => [p.course_id, p.subject_id, p.batch_id].join("/");
const clock = (d) => {
  if (!d) return "";
  const t = new Date(d);
  return new Date(t.getTime() - 60000 * t.getTimezoneOffset())
    .toISOString()
    .slice(0, 16);
};
const instant = (v) => new Date(v).toISOString();
export function AssignmentForm({ scope, a, ctx }) {
  const [key, set] = useState(a ? pathKey(a) : ""),
    [module, choose] = useState(a?.module_id || "");
  const path = scope.paths.find((p) => pathKey(p) === key);
  const modules = scope.modules.filter(
    (m) => m.subject_id === path?.subject_id,
  );
  const topics = modules.find((m) => m.id === module)?.topics || [];
  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const v = Object.fromEntries(data);
    if (!path || !data.has("formats"))
      return window.alert(
        "Choose a teaching scope and at least one answer format.",
      );
    const result = await ctx.send(
      a ? "/" + a.id : "",
      {
        ...v,
        course_id: path.course_id,
        subject_id: path.subject_id,
        batch_id: path.batch_id,
        module_id: module || null,
        topic_id: v.topic_id || null,
        maximum: Number(v.maximum),
        formats: data.getAll("formats"),
        allow_late: data.has("allow_late"),
        allow_retry: data.has("allow_retry"),
        available_at: instant(v.available_at),
        due_at: instant(v.due_at),
        ...(a ? { revision: a.revision } : {}),
      },
      a ? "PATCH" : "POST",
    );
    if (result && !a) ctx.navigate(ctx.path + "/" + result.id);
  }
  return (
    <form onSubmit={submit} className="stack">
      <label>
        Title
        <input name="title" maxLength={200} required defaultValue={a?.title} />
      </label>
      <label>
        Course / subject / audience
        <select
          required
          value={key}
          onChange={(e) => {
            set(e.target.value);
            choose("");
          }}
        >
          <option value="">Select assigned scope</option>
          {scope.paths.map((p) => (
            <option key={pathKey(p)} value={pathKey(p)}>
              {p.course} / {p.subject} / {p.batch || "All enrolled Students"}
            </option>
          ))}
        </select>
      </label>
      <div className="task-grid">
        <label>
          Module
          <select value={module} onChange={(e) => choose(e.target.value)}>
            <option value="">Whole subject</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <select name="topic_id" key={module} defaultValue={a?.topic_id || ""}>
            <option value="">All applicable topics</option>
            {topics.map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Description
        <textarea
          required
          name="description"
          maxLength={4000}
          defaultValue={a?.description}
        />
      </label>
      <label>
        Detailed instructions
        <textarea
          required
          name="instructions"
          rows="6"
          maxLength={24000}
          defaultValue={a?.instructions}
        />
      </label>
      <div className="task-grid">
        <label>
          Maximum marks
          <input
            type="number"
            name="maximum"
            min="0"
            step="any"
            required
            defaultValue={a?.maximum}
          />
        </label>
        <label>
          Available from
          <input
            type="datetime-local"
            name="available_at"
            required
            defaultValue={clock(a?.available_at)}
          />
        </label>
        <label>
          Deadline
          <input
            type="datetime-local"
            name="due_at"
            required
            defaultValue={clock(a?.due_at)}
          />
        </label>
      </div>
      <fieldset>
        <legend>Allowed answers · choose at least one</legend>
        <div className="task-actions">
          {formats.map((f) => (
            <label key={f}>
              <input
                type="checkbox"
                name="formats"
                value={f}
                defaultChecked={(a?.formats || ["text", "pdf"]).includes(f)}
              />{" "}
              {f === "text" ? "Typed answer" : f.toUpperCase()}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <input
          type="checkbox"
          name="allow_late"
          defaultChecked={a?.allow_late}
        />{" "}
        Accept late first submissions
      </label>
      <label>
        <input
          type="checkbox"
          name="allow_retry"
          defaultChecked={a?.allow_retry}
        />{" "}
        Allow individual resubmission requests
      </label>
      <button className="btn" disabled={ctx.busy}>
        Save assignment draft
      </button>
    </form>
  );
}
export function Status({ a, ctx }) {
  if (a.status === "ARCHIVED") return null;
  const actions = {
    DRAFT: ["PUBLISHED", "ARCHIVED"],
    PUBLISHED: ["DRAFT", "CLOSED", "ARCHIVED"],
    CLOSED: ["PUBLISHED", "ARCHIVED"],
  };
  function change(status, due_at) {
    const label = {
      PUBLISHED: "Publish",
      DRAFT: "Unpublish",
      CLOSED: "Close submissions for",
      ARCHIVED: "Permanently archive",
      EXTEND: "Extend deadline for",
    }[status];
    if (window.confirm(label + " " + a.title + "?"))
      ctx.send("/" + a.id + "/status", {
        status,
        due_at,
        revision: a.revision,
      });
  }
  return (
    <div className="stack">
      <div className="task-actions">
        {actions[a.status].map((s) => (
          <button
            key={s}
            className="textlink"
            disabled={ctx.busy}
            onClick={() => change(s)}
          >
            {
              {
                DRAFT: "Unpublish",
                CLOSED: "Close submissions",
                ARCHIVED: "Archive",
                PUBLISHED: a.status === "CLOSED" ? "Reopen" : "Publish",
              }[s]
            }
          </button>
        ))}
      </div>
      <form
        className="task-actions"
        onSubmit={(e) => {
          e.preventDefault();
          change("EXTEND", instant(e.currentTarget.elements.extension.value));
        }}
      >
        <label>
          Extend original deadline
          <input type="datetime-local" name="extension" required />
        </label>
        <button className="textlink" disabled={ctx.busy}>
          Extend
        </button>
      </form>
    </div>
  );
}
export function Attachments({
  ctx,
  a,
  files,
  edit,
  work,
  limit,
  size,
  pending,
}) {
  const [replace, set] = useState("");
  const revision = work?.revision ?? a.revision;
  const params = work ? { work: work.id } : {};
  const extensions = (work ? a.formats : formats)
    .filter((f) => f !== "text")
    .map((f) => (f === "jpg" ? ".jpg,.jpeg" : "." + f))
    .join(",");
  return (
    <div className="stack">
      {files.map((f) => {
        const url = base + ctx.path + "/" + a.id + "/files/" + f.id;
        return (
          <div key={f.id} className="task-actions">
            <span>
              {f.filename} · {bytes(f.bytes)}
            </span>
            {!f.mime.includes("officedocument") && (
              <a
                className="textlink"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                Preview
              </a>
            )}
            <a className="textlink" href={url + "?download=1"} download>
              Download
            </a>
            {edit && (
              <>
                <button
                  className="textlink"
                  onClick={() => {
                    set(replace === f.id ? "" : f.id);
                    pending(false);
                  }}
                >
                  {replace === f.id ? "Cancel replacement" : "Replace"}
                </button>
                <button
                  className="textlink"
                  disabled={ctx.busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove " + f.filename + " from this draft?",
                      )
                    )
                      ctx.send(
                        "/" +
                          a.id +
                          "/files?" +
                          new URLSearchParams({
                            ...params,
                            revision,
                            replace: f.id,
                          }),
                        {},
                        "DELETE",
                      );
                  }}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        );
      })}
      {edit && extensions && (
        <>
          <small>
            {files.length} of {limit} attachments ·{" "}
            {replace
              ? "Choose a replacement for " +
                files.find((f) => f.id === replace)?.filename
              : "Upload and scan before preview or submission."}
          </small>
          {(files.length < limit || replace) && (
            <Upload
              key={revision + replace}
              slot="files"
              item={{ id: a.id, revision }}
              limit={size}
              path={ctx.path}
              assignment={{
                params: { ...params, replace },
                extensions,
                pending,
              }}
              refresh={ctx.refresh}
            />
          )}
        </>
      )}
    </div>
  );
}
export function Grade({ ctx, a, work, entry }) {
  const grade = work.evaluations[0];
  const released = !!grade?.released_at;
  const send = (data) =>
    ctx.send("/" + a.id + "/submissions/" + entry.order_id + "/evaluate", {
      work: work.id,
      revision: grade?.revision || 0,
      ...data,
    });
  if (!["PUBLISHED", "CLOSED"].includes(a.status) || work.requested_at)
    return null;
  return (
    <section className="panel stack">
      <h2>Evaluate version {work.version}</h2>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const action = e.nativeEvent.submitter?.value || "draft";
          if (
            action === "release" &&
            !window.confirm("Release these marks and feedback to the Student?")
          )
            return;
          send({
            action,
            marks: Number(f.get("marks")),
            feedback: f.get("feedback"),
          });
        }}
      >
        <label>
          Marks out of {a.maximum}
          <input
            type="number"
            name="marks"
            step="any"
            min="0"
            max={a.maximum}
            required
            defaultValue={grade?.marks}
          />
        </label>
        <label>
          Written feedback
          <textarea
            name="feedback"
            required
            maxLength={8000}
            defaultValue={grade?.feedback}
          />
        </label>
        <div className="task-actions">
          {!released && (
            <button disabled={ctx.busy} className="textlink" value="draft">
              Save evaluation draft
            </button>
          )}
          <button className="btn" value="release" disabled={ctx.busy}>
            {released ? "Release corrected result" : "Release result"}
          </button>
        </div>
      </form>
      {a.allow_retry && entry.eligible && a.status === "PUBLISHED" && (
        <details>
          <summary>Request a revised submission</summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (window.confirm("Authorize one revised submission?"))
                send({ ...f, action: "request", due_at: instant(f.due_at) });
            }}
          >
            <label>
              Reason
              <textarea required maxLength={2000} name="reason" />
            </label>
            <label>
              Feedback
              <textarea required maxLength={8000} name="feedback" />
            </label>
            <label>
              Revised deadline
              <input type="datetime-local" name="due_at" required />
            </label>
            <button className="btn" disabled={ctx.busy}>
              Request revision
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
export function History({ a, history, ctx }) {
  const versions = history.filter((w) => w.submitted_at);
  return (
    <>
      {versions.map((w, i) => (
        <article key={w.id} className="panel stack">
          <h3>
            Version {w.version} {i === 0 ? "· Current submission" : ""}
          </h3>
          <p>
            {when(w.submitted_at)} · {w.late ? "Late" : "On time"} · Deadline{" "}
            {when(w.deadline)}
          </p>
          <p className="whitespace-pre-wrap">{w.answer}</p>
          {w.notes && <p>Notes · {w.notes}</p>}
          <Attachments ctx={ctx} a={a} files={w.files} />
          {w.requested_at && (
            <div className="task-note">
              <strong>Revision requested · {when(w.requested_at)}</strong>
              <p>{w.reason}</p>
              <p>{w.request_feedback}</p>Revised deadline ·{" "}
              {when(w.revised_due)}
            </div>
          )}
          {!w.evaluations.length && !w.requested_at && (
            <p>Awaiting evaluation</p>
          )}
          {w.evaluations.map((g, index) => (
            <div key={g.id} className="task-note">
              <strong>
                {index
                  ? "Earlier grade"
                  : g.released_at
                    ? "Released"
                    : "Evaluation draft"}{" "}
                · {g.marks} / {g.maximum} (
                {((Number(g.marks) / Number(g.maximum)) * 100).toFixed(2)}%)
              </strong>
              <p className="whitespace-pre-wrap">{g.feedback}</p>
              <small>
                Evaluated {when(g.evaluated_at)}{" "}
                {g.released_at && " · Released " + when(g.released_at)}
              </small>
            </div>
          ))}
        </article>
      ))}
    </>
  );
}
