import { useState } from "react";
import { Link } from "react-router-dom";
import { when } from "../learning/Files";
import { AssignmentForm, Status, Attachments, History, Grade } from "./Forms";
import { Submissions } from "./Reports";
function StudentDraft({ data, ctx, work }) {
  const { a, entry } = data;
  const [pending, setPending] = useState(false);
  const [answer, write] = useState(work?.answer || ""),
    [notes, note] = useState(work?.notes || "");
  const dirty = !work || answer !== work.answer || notes !== work.notes;
  const version = (entry.version || 0) + 1;
  const [review, show] = useState(false);
  async function submit() {
    if (
      !window.confirm(
        "Submit version " + version + "? This copy cannot be changed.",
      )
    )
      return;
    await ctx.send("/" + a.id + "/submit", {
      work: work.id,
      revision: work.revision,
      assignment_revision: a.revision,
    });
  }
  return (
    <section className="panel stack">
      <h2>
        {entry.work_id ? "Revised submission" : "Your submission"} · Version{" "}
        {version}
      </h2>
      <p>
        Save a private draft before attaching files. Notes alone do not count as
        an answer.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          ctx.send(
            "/" + a.id + "/submission/draft",
            { version, revision: work?.revision || 0, answer, notes },
            "PUT",
          );
        }}
      >
        {a.formats.includes("text") && (
          <label>
            Text answer
            <textarea
              disabled={pending}
              rows={6}
              maxLength={50000}
              value={answer}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        )}
        <label>
          Optional notes
          <textarea
            disabled={pending}
            maxLength={4000}
            value={notes}
            onChange={(e) => note(e.target.value)}
          />
        </label>
        <button className="textlink" disabled={!dirty || pending || ctx.busy}>
          {work ? "Save changes" : "Save private draft"}
        </button>
      </form>
      {work && !dirty && (
        <>
          <Attachments
            key={work.revision}
            ctx={ctx}
            a={a}
            files={work.files}
            work={work}
            limit={data.limit}
            size={data.bytes}
            edit
            pending={setPending}
          />
          <button
            className="btn"
            disabled={
              ctx.busy || pending || (!work.answer && !work.files.length)
            }
            onClick={() => show(true)}
          >
            Review submission
          </button>
          {review && !pending && (
            <section className="task-note stack">
              <h3>Final review</h3>
              <p className="whitespace-pre-wrap">{work.answer}</p>
              <p>{work.notes}</p>
              <p>{work.files.map((f) => f.filename).join(", ")}</p>
              <button disabled={ctx.busy} className="btn" onClick={submit}>
                Confirm and submit
              </button>
            </section>
          )}
        </>
      )}
      {work && dirty && (
        <small>Save changes before uploading or submitting.</small>
      )}
    </section>
  );
}
function Reference({ data, ctx }) {
  const { a, files, editable } = data;
  const [pending, setPending] = useState(false);
  return (
    <section className="panel stack">
      <h2>Instructions</h2>
      <p className="whitespace-pre-wrap">{a.instructions}</p>
      <p>
        Accepted answers ·{" "}
        {a.formats
          .map((f) => (f === "text" ? "Typed text" : f.toUpperCase()))
          .join(", ")}
      </p>
      <p>
        Initial submissions ·{" "}
        {a.allow_late ? "Late allowed" : "Deadline enforced"} ·{" "}
        {a.allow_retry ? "Revisions by Faculty request" : "No revisions"}
      </p>
      <Attachments
        a={a}
        ctx={ctx}
        files={files}
        edit={editable}
        limit={data.limit}
        size={data.bytes}
        pending={setPending}
      />
      {ctx.faculty && !pending && <Status a={a} ctx={ctx} />}
    </section>
  );
}
export function Detail({ ctx, data }) {
  const { a, entry, history, canSubmit } = data;
  const draft = history?.find((w) => !w.submitted_at);
  const latest = history?.find((w) => w.submitted_at);
  return (
    <>
      <h1>{a.title}</h1>
      <p>
        {[
          a.course,
          a.subject,
          a.module,
          a.topic,
          a.batch || "Course-wide",
          a.faculty,
        ]
          .filter(Boolean)
          .join(" / ")}
      </p>
      <p className="whitespace-pre-wrap">{a.description}</p>
      <div className="task-note">
        <strong>
          {a.status} · {a.maximum} marks
        </strong>
        <p>
          Available {when(a.available_at)} · Due {when(a.due_at)}
        </p>
        {entry && (
          <p>
            {entry.state}{" "}
            {entry.revised_due && " · Revised deadline " + when(entry.deadline)}
          </p>
        )}
      </div>
      <Reference data={data} ctx={ctx} key={a.revision} />
      {ctx.student ? (
        <>
          {latest?.requested_at && (
            <div className="task-note">
              <strong>Resubmission required</strong>
              <p>{latest.reason}</p>
              <p>{latest.request_feedback}</p>Submit by{" "}
              {when(latest.revised_due)}
            </div>
          )}
          {canSubmit ? (
            <StudentDraft
              data={data}
              ctx={ctx}
              key={draft?.revision || "new"}
              work={draft}
            />
          ) : (
            <p>
              {entry.work_id && !entry.revised_due
                ? "Submission received."
                : "Submissions are closed."}
            </p>
          )}
          <h2>Submission history</h2>
          <History {...{ ctx, a, history }} />
          {!latest && <p>No final submission yet.</p>}
        </>
      ) : (
        <>
          {data.editable && (
            <details className="panel">
              <summary>Edit draft</summary>
              <AssignmentForm
                key={a.revision}
                scope={data.scope}
                a={a}
                ctx={ctx}
              />
            </details>
          )}
          {ctx.faculty && a.status === "DRAFT" && !data.editable && (
            <p>
              Existing work locks instructions, attachments, audience and
              grading rules. You can still extend the deadline.
            </p>
          )}
          <details className="panel">
            <summary>Assignment and submission activity</summary>
            {data.events.map((v, i) => (
              <div key={i}>
                <p>
                  {when(v.created_at)} · {v.actor} ·{" "}
                  {v.action.replaceAll("_", " ")}
                </p>
                {v.details?.instructions && (
                  <details>
                    <summary>Revision {v.details.revision}</summary>
                    <p>
                      {v.details.title} · {v.details.maximum} marks · Due{" "}
                      {when(v.details.due_at)}
                    </p>
                    <p>{v.details.instructions}</p>
                  </details>
                )}
                {v.action === "extended" && (
                  <p>New deadline · {when(v.details.due_at)}</p>
                )}
              </div>
            ))}
          </details>
          <Submissions ctx={ctx} id={a.id} />
        </>
      )}
    </>
  );
}
export function Review({ ctx, data }) {
  const { a, entry, history } = data;
  return (
    <>
      <Link className="textlink" to={ctx.path + "/" + a.id}>
        ← {a.title}
      </Link>
      <h1>{entry.student}</h1>
      <p>Student ID · {entry.student_id}</p>
      <p>
        {entry.allocated_batch || a.batch || "Course-wide"} · {entry.state} ·{" "}
        {entry.eligible ? "Current roster" : "Historical record"}
      </p>
      {!history.length && <p>No final work received.</p>}
      <History {...{ ctx, a, history }} />
      {ctx.faculty && history.length > 0 && (
        <Grade
          key={history[0].id + ":" + history[0].evaluations.length}
          ctx={ctx}
          a={a}
          work={history[0]}
          entry={entry}
        />
      )}
    </>
  );
}
