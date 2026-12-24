import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../context/Session";
import { account } from "../../api/account";
import { Records } from "../profile/Account";
import { when } from "../learning/Files";
import { Editor } from "./Editor";
import { Run } from "./Run";
import { Filter, Pages, Reports, stage, status } from "./Reports";
import "../assignments/assignments.css";
function Review({ t, faculty, student, act }) {
  const g = student ? t.result : t.grade,
    questions = student ? g?.questions : t.paper;
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      manual = {};
    questions.forEach((q, i) => {
      if (g.parts[i].manual)
        manual[q.id] = {
          marks: f.get("m" + i) === "" ? null : Number(f.get("m" + i)),
          feedback: f.get("f" + i),
        };
    });
    act({
      action: "grade",
      manual,
      id: t.id,
      revision: t.revision,
      draft: e.nativeEvent.submitter.value === "draft",
      feedback: f.get("feedback"),
      reason: f.get("reason") || "",
    });
  }
  return (
    <details className="panel">
      <summary>
        Attempt {t.num} · {status(t)} {t.timeout && "· Timed out"}{" "}
        {g?.complete && " · " + g.total + " marks"}
      </summary>
      <p>
        Started {when(t.started)} · Submitted {when(t.submitted)} · Deadline{" "}
        {when(t.deadline)}
      </p>
      {t.result && (
        <strong>
          {t.result.total} marks · {t.result.percent}% · {t.result.outcome} ·
          Released {when(t.result.released)}
        </strong>
      )}
      {g && (
        <form className="stack" onSubmit={submit}>
          <p>
            Evaluated {when(g.evaluated)} · {g.feedback}
          </p>
          {questions.map((q, i) => {
            const part = g.parts[i];
            return (
              <div className="task-note" key={q.id}>
                <strong>{q.prompt}</strong>
                {!student && (
                  <p>
                    Answer · {String(t.answers[q.id]?.value ?? "—")} · Model{" "}
                    {q.model}
                  </p>
                )}
                {q.key && (
                  <p>
                    Key · {q.key.join(", ")} {q.explanation}
                  </p>
                )}
                <p>
                  {part.marks ?? "Pending"} / {q.marks} · {part.feedback}
                </p>
                {faculty && part.manual && (
                  <>
                    <label>
                      Marks
                      <input
                        name={"m" + i}
                        type="number"
                        min="0"
                        max={q.marks}
                        defaultValue={part.marks ?? ""}
                      />
                    </label>
                    <label>
                      Feedback
                      <textarea name={"f" + i} defaultValue={part.feedback} />
                    </label>
                  </>
                )}
              </div>
            );
          })}
          {faculty && (
            <>
              <label>
                Overall feedback
                <textarea name="feedback" defaultValue={g.feedback} />
              </label>
              {g.complete && (
                <label>
                  Correction reason
                  <input required name="reason" />
                </label>
              )}
              <div className="task-actions">
                <button value="draft">Save draft</button>
                <button className="btn" value="complete">
                  Complete evaluation
                </button>
                {g.complete && t.result?.version !== t.revision && (
                  <button
                    type="button"
                    onClick={() =>
                      act({ action: "release", id: t.id, revision: t.revision })
                    }
                  >
                    Release result
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      )}
    </details>
  );
}
function Detail({ a, faculty, student, send, path, begin }) {
  const c = a.config,
    act = (v) => send(a.id, v);
  const rows = a.rows.map((r) => ({
    ...r,
    search: r.student + " " + r.student_id,
    state: r.attempts[0] ? status(r.attempts[0]) : "Not started",
  }));
  return (
    <>
      <Link to={path}>← All assessments</Link>
      <h1>{c.title}</h1>
      <p>
        {a.course} / {a.subject} / {a.batch || "Course-wide"} · {a.faculty}
      </p>
      <p>{c.description}</p>
      <strong>
        {a.stage} · {when(a.opens)} – {when(a.ends)} · {c.minutes} minutes
      </strong>
      <p>
        {a.types.length} questions · {[...new Set(a.types)].join(", ")} ·{" "}
        {c.total} marks · Passing marks {c.pass ?? "not configured"} · Limit{" "}
        {c.limit}
      </p>
      <p className="whitespace-pre-wrap">{c.instructions}</p>
      <p>
        Exact choice matching. No partial or negative objective marks. Written
        answers require review. Blank answers earn zero. Only confirmed saves
        count. Time ends at the earlier of your duration or the scheduled close,
        even offline. Submission is final. Results require Faculty release after
        closing.
      </p>
      {!student && (
        <details className="panel">
          <summary>Preview paper and scoring</summary>
          <p>
            Shuffle questions {String(c.shuffle)} · Shuffle options{" "}
            {String(c.mix)} · Release keys {String(c.keys)} · Extra attempts{" "}
            {String(c.extra)}
          </p>
          {a.paper.map((q, i) => (
            <p key={q.id}>
              {i + 1}. {q.prompt} · {q.options.join(" / ")} · {q.key.join(", ")}{" "}
              {q.model} · {q.marks} marks
            </p>
          ))}
        </details>
      )}
      {faculty && (
        <div className="task-actions">
          {(
            {
              Draft: ["Published", "Archived"],
              Published: [
                "Closed",
                ...(rows.every((r) => !r.attempts.length) ? ["Draft"] : []),
              ],
              Closed: ["Archived"],
            }[a.status] || []
          ).map((s) => (
            <button
              key={s}
              className="textlink"
              onClick={() =>
                window.confirm("Change to " + s + "?") &&
                act({ action: "status", revision: a.revision, status: s })
              }
            >
              Set {s}
            </button>
          ))}
          <button
            className="btn"
            onClick={() =>
              window.confirm("Release all completed unpublished results?") &&
              act({ action: "bulk" })
            }
          >
            Bulk release
          </button>
        </div>
      )}
      <Filter rows={rows} keys={student ? [] : ["state"]}>
        {(filtered) => (
          <Pages
            rows={filtered}
            render={(r) => {
              const current = r.attempts.find((t) => !t.submitted),
                left = c.limit + r.extra - r.attempts.length;
              return (
                <section className="stack panel" key={r.enrollment}>
                  <strong>
                    {r.student} · {r.state}
                  </strong>
                  <small>
                    {r.student_id} · {left} remaining · {r.extra} additional
                    authorized
                  </small>
                  {student &&
                    (current || (left > 0 && a.stage === "Available") ? (
                      <button
                        className="btn"
                        onClick={() => begin(current, r.attempts.length + 1)}
                      >
                        {current ? "Continue" : "Start timed attempt"}
                      </button>
                    ) : (
                      <p>
                        {left
                          ? "Outside availability"
                          : "Attempt limit reached"}
                      </p>
                    ))}
                  {faculty &&
                    c.extra &&
                    !left &&
                    !current &&
                    a.stage === "Available" && (
                      <button
                        className="textlink"
                        onClick={() =>
                          act({
                            action: "grant",
                            enrollment: r.enrollment,
                            extra: r.extra,
                          })
                        }
                      >
                        Authorize one more attempt
                      </button>
                    )}
                  {r.attempts.map((t) => (
                    <Review
                      key={t.id + ":" + t.revision}
                      {...{ t, act, student, faculty }}
                    />
                  ))}
                </section>
              );
            }}
          />
        )}
      </Filter>
    </>
  );
}
export function Exams() {
  const { user } = useSession(),
    { id } = useParams(),
    cache = useQueryClient();
  const student = user.role === "STUDENT",
    faculty = user.role === "FACULTY",
    path = "/" + user.role.toLowerCase() + "/assessments",
    url = id ? path + "/" + id : path;
  const [edit, set] = useState(null),
    [msg, say] = useState(""),
    [run, start] = useState(null),
    [sort, order] = useState(false);
  const refresh = () =>
    cache.invalidateQueries({
      queryKey: ["private", user.id],
      predicate: (q) => q.queryKey[2]?.startsWith?.(path),
    });
  async function send(key, body) {
    try {
      const r = await account(path + "/" + key, body);
      await refresh();
      say("Changes saved.");
      return r;
    } catch (e) {
      say(e.message);
    }
  }
  function done(t) {
    start(null);
    say(
      "Submitted " + when(t.submitted) + (t.timeout ? " · Time expired" : ""),
    );
    refresh();
  }
  async function begin(current, number) {
    try {
      if (
        !current &&
        !window.confirm(
          "Start the timed attempt now? The timer continues if you leave.",
        )
      )
        return;
      const t = current || (await account(url, { action: "start", number }));
      const r = await account(url, { action: "resume", id: t.id });
      if (r.submitted) done(r);
      else start({ ...r, exam: id });
    } catch (e) {
      say(e.message);
    }
  }
  return (
    <div className="assignment-area stack">
      <p role="status">{msg}</p>
      <Records path={url}>
        {(db) => {
          const list = db.list.map((a) => ({
            ...a,
            title: a.config.title,
            kind: a.config.kind,
            search: a.config.title,
            stage: stage(a, Date.parse(db.now)),
          }));
          if (run && run.exam === id)
            return (
              <>
                <h1>{list[0].title}</h1>
                <Run initial={run} url={url} done={done} />
              </>
            );
          return (
            <>
              {id ? (
                <Detail
                  a={list[0]}
                  {...{ student, faculty, path, send, begin }}
                />
              ) : (
                <>
                  <h1>Quizzes and examinations</h1>
                  <Reports {...{ list, student }} />
                  {faculty && (
                    <>
                      <details>
                        <summary>Teaching scope</summary>
                        {db.scope.paths.map((p, i) => (
                          <p key={i}>
                            {p.course} / {p.subject} /{" "}
                            {p.batch || "Course-wide"}
                          </p>
                        ))}
                      </details>
                      <div className="task-actions">
                        <button
                          className="btn"
                          onClick={() => set({ question: true })}
                        >
                          New question
                        </button>
                        <button className="btn" onClick={() => set({})}>
                          Create quiz or exam
                        </button>
                      </div>
                      {edit && (
                        <Editor
                          key={edit.item?.id || String(edit.question)}
                          {...edit}
                          db={db}
                          send={send}
                          close={() => set(null)}
                        />
                      )}
                      <details className="panel">
                        <summary>Question bank · {db.bank.length}</summary>
                        <Filter
                          rows={db.bank.map((q) => ({
                            ...q,
                            ...q.body,
                            search: q.body.prompt,
                          }))}
                          keys={[
                            "course",
                            "subject",
                            "module",
                            "topic",
                            "difficulty",
                            "type",
                          ]}
                        >
                          {(rows) => (
                            <Pages
                              rows={rows}
                              render={(q) => (
                                <div key={q.id} className="task-note">
                                  <strong>
                                    {q.prompt} · {q.marks} marks
                                  </strong>
                                  <p>
                                    {q.options.join(" / ")} · Key{" "}
                                    {q.key.join(", ")} {q.model}
                                  </p>
                                  <small>
                                    Used in {q.usage.join(", ") || "no papers"}{" "}
                                    · Updated {when(q.updated_at)}
                                  </small>
                                  {q.archived ? (
                                    " Archived"
                                  ) : (
                                    <div className="task-actions">
                                      <button
                                        onClick={() =>
                                          set({ item: q, question: true })
                                        }
                                      >
                                        Edit
                                      </button>
                                      <button
                                        onClick={() =>
                                          window.confirm("Archive question?") &&
                                          send("question", {
                                            ...Object.fromEntries(
                                              [
                                                "id",
                                                "revision",
                                                "course_id",
                                                "subject_id",
                                                "module_id",
                                                "topic_id",
                                                "batch_id",
                                                "body",
                                              ].map((k) => [k, q[k]]),
                                            ),
                                            archived: true,
                                          })
                                        }
                                      >
                                        Archive
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            />
                          )}
                        </Filter>
                      </details>
                    </>
                  )}
                  <button className="textlink" onClick={() => order(!sort)}>
                    Sort by {sort ? "recent" : "nearest start"}
                  </button>
                  <Filter
                    rows={sort ? [...list].reverse() : list}
                    keys={[
                      "kind",
                      "course",
                      "subject",
                      "batch",
                      "faculty",
                      "stage",
                    ]}
                  >
                    {(rows) => (
                      <Pages
                        rows={rows}
                        render={(a) => (
                          <article key={a.id} className="panel stack">
                            <Link className="textlink" to={path + "/" + a.id}>
                              {a.kind} · {a.title} →
                            </Link>
                            <p>
                              {a.course} / {a.subject} /{" "}
                              {a.batch || "Course-wide"} · {a.faculty}
                            </p>
                            <p>
                              {a.stage} · {when(a.opens)} – {when(a.ends)}
                            </p>
                            <p>
                              {a.types.length} questions · {a.config.total}{" "}
                              marks · {a.config.minutes} minutes ·{" "}
                              {a.config.limit} attempts
                            </p>
                            {student && (
                              <strong>
                                {a.rows[0]?.attempts[0]
                                  ? status(a.rows[0].attempts[0])
                                  : a.stage}
                              </strong>
                            )}
                            {faculty && a.status === "Draft" && (
                              <button
                                className="textlink"
                                onClick={() => set({ item: a })}
                              >
                                Edit draft
                              </button>
                            )}
                          </article>
                        )}
                      />
                    )}
                  </Filter>
                </>
              )}
              {db.events && (
                <details>
                  <summary>Recent assessment activity</summary>
                  {db.events.map((e, i) => (
                    <p key={i}>
                      {when(e.at)} · {e.actor} · {e.action} {e.details?.reason}
                    </p>
                  ))}
                </details>
              )}
            </>
          );
        }}
      </Records>
    </div>
  );
}
