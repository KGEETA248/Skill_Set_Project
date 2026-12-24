import { useState, useRef, useEffect } from "react";
import { account } from "../../api/account";
export function Run({ url, initial, done }) {
  const [values, set] = useState(initial.answers),
    [i, go] = useState(0),
    [msg, say] = useState("Saved answers restored"),
    [seconds, tick] = useState(null),
    [busy, lock] = useState(false);
  const state = useRef({
    values: initial.answers,
    revision: initial.revision,
    end:
      performance.now() +
      Date.parse(initial.deadline) -
      Date.parse(initial.now),
    dirty: false,
  });
  const s = state.current,
    qs = initial.questions,
    q = qs[i],
    answer = values[q.id] || {
      value: q.options.length ? [] : "",
      review: false,
    };
  const answered = (q) => !!values[q.id]?.value.length;
  const count = qs.filter(answered).length;
  async function flush() {
    if (s.stopped) return false;
    if (s.running) await s.running;
    if (!s.dirty) return !s.conflict;
    if (s.conflict) return false;
    const copy = s.values;
    s.running = (async () => {
      try {
        const r = await account(url, {
          action: "save",
          id: initial.id,
          revision: s.revision,
          answers: copy,
        });
        if (r.submitted) {
          s.stopped = true;
          done(r);
          return false;
        }
        s.revision = r.revision;
        s.end =
          performance.now() + Date.parse(initial.deadline) - Date.parse(r.now);
        if (copy === s.values) {
          s.dirty = false;
          say("Saved");
        }
        return true;
      } catch (e) {
        s.conflict = e.status === 409;
        say(
          s.conflict
            ? "Attempt changed. Reload to restore server answers."
            : "Unsaved · " + e.message + " Retrying…",
        );
        return false;
      } finally {
        s.running = null;
      }
    })();
    return s.running;
  }
  const actions = useRef();
  actions.current = {
    flush,
    expire: async () => {
      if (s.finishing || s.stopped) return;
      s.finishing = true;
      lock(true);
      try {
        const r = await account(url, { action: "resume", id: initial.id });
        if (r.submitted) {
          s.stopped = true;
          done(r);
        } else {
          s.end =
            performance.now() +
            Date.parse(initial.deadline) -
            Date.parse(r.now);
          lock(false);
        }
      } catch {
        say("Time elapsed. Reconnecting for confirmation…");
      } finally {
        s.finishing = false;
      }
    },
  };
  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((s.end - performance.now()) / 1000));
      tick(left);
      if (!left) actions.current.expire();
      else if (s.dirty && !s.running && performance.now() - s.changed > 500) {
        s.changed = performance.now() + 1500;
        actions.current.flush();
      }
    }, 500);
    const warn = (e) => {
      if (s.dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", warn);
    };
  }, [s]);
  function change(patch) {
    s.values = { ...s.values, [q.id]: { ...answer, ...patch } };
    set(s.values);
    s.dirty = true;
    s.changed = performance.now();
    say("Unsaved · saving soon");
  }
  async function finish() {
    if (
      !window.confirm(
        "Submit " +
          count +
          " answered and " +
          (qs.length - count) +
          " unanswered questions? This is final.",
      )
    )
      return;
    lock(true);
    try {
      if (!(await flush()) || s.dirty) return;
      const r = await account(url, {
        action: "submit",
        id: initial.id,
        revision: s.revision,
      });
      s.stopped = true;
      done(r);
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="row">
        <strong role="timer">
          {seconds === null
            ? "Synchronizing…"
            : Math.floor(seconds / 60) +
              ":" +
              String(seconds % 60).padStart(2, "0")}{" "}
          remaining
        </strong>
        <small role="status">{msg}</small>
      </div>
      <fieldset disabled={busy || seconds === 0} className="stack">
        <legend>
          Question {i + 1} of {qs.length} · {q.marks} marks
        </legend>
        <h2>{q.prompt}</h2>
        {q.options.length ? (
          q.options.map((o) => (
            <label key={o}>
              <input
                type={q.type === "Multiple" ? "checkbox" : "radio"}
                name="choice"
                checked={answer.value.includes(o)}
                onChange={(e) =>
                  change({
                    value:
                      q.type === "Multiple"
                        ? e.target.checked
                          ? [...answer.value, o]
                          : answer.value.filter((x) => x !== o)
                        : [o],
                  })
                }
              />{" "}
              {o}
            </label>
          ))
        ) : (
          <textarea
            aria-label="Answer"
            maxLength={12000}
            rows={q.type === "Short" ? 2 : 9}
            value={answer.value}
            onChange={(e) => change({ value: e.target.value })}
          />
        )}
        <label>
          <input
            type="checkbox"
            checked={answer.review}
            onChange={(e) => change({ review: e.target.checked })}
          />{" "}
          Mark for review
        </label>
        <button
          className="textlink"
          onClick={() => change({ value: q.options.length ? [] : "" })}
        >
          Clear answer
        </button>
        <div className="task-actions">
          <button disabled={!i} onClick={() => go(i - 1)}>
            ← Previous
          </button>
          <button disabled={i === qs.length - 1} onClick={() => go(i + 1)}>
            Next →
          </button>
        </div>
        <p>
          {count} answered · {qs.length - count} unanswered · ★ marked for
          review
        </p>
        <nav className="task-actions">
          {qs.map((x, n) => (
            <button
              key={x.id}
              aria-current={n === i ? "step" : undefined}
              className={n === i ? "btn" : "task-note"}
              onClick={() => go(n)}
            >
              {n + 1}
              {answered(x) ? " ✓" : " ○"}
              {values[x.id]?.review ? " ★" : ""}
            </button>
          ))}
        </nav>
        <button className="btn" onClick={finish}>
          Finish and submit
        </button>
      </fieldset>
    </section>
  );
}
