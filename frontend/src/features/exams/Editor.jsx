import { useState } from "react";
const key = (x) => [x.course_id, x.subject_id, x.batch_id].join("/");
function Scope({ scope, set, selection }) {
  const modules = scope.modules.filter(
    (m) => m.subject_id === selection?.subject_id,
  );
  return (
    <div className="task-grid">
      <label>
        Course / subject / batch
        <select
          required
          value={selection ? key(selection) : ""}
          onChange={(e) =>
            set(scope.paths.find((p) => key(p) === e.target.value))
          }
        >
          <option value="">Select scope</option>
          {scope.paths.map((p) => (
            <option key={key(p)} value={key(p)}>
              {p.course} / {p.subject} / {p.batch || "Course-wide"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Module
        <select
          value={selection?.module_id || ""}
          onChange={(e) =>
            set({
              ...selection,
              module_id: e.target.value || null,
              topic_id: null,
            })
          }
        >
          <option value="">All</option>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Topic
        <select
          value={selection?.topic_id || ""}
          onChange={(e) =>
            set({ ...selection, topic_id: e.target.value || null })
          }
        >
          <option value="">All</option>
          {modules
            .find((m) => m.id === selection?.module_id)
            ?.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
const local = (v) =>
  v
    ? new Date(Date.parse(v) - new Date(v).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
const lines = (s) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
export function Editor({ db, send, item, question, close }) {
  const [selection, set] = useState(item),
    [type, choose] = useState(item?.body?.type || "Single"),
    [paper, update] = useState(item?.paper || []);
  const config = item?.config || {},
    body = item?.body || {};
  const objective = ["Single", "Multiple", "Boolean"].includes(type);
  const total = paper.reduce((n, q) => n + Number(q.marks), 0);
  function move(i, d) {
    const a = paper.slice();
    a.splice(i + d, 0, ...a.splice(i, 1));
    update(a);
  }
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const v = {
      course_id: selection.course_id,
      subject_id: selection.subject_id,
      batch_id: selection.batch_id,
      module_id: selection.module_id || null,
      topic_id: selection.topic_id || null,
      ...(item ? { id: item.id, revision: item.revision } : {}),
    };
    if (question) {
      v.archived = false;
      v.body = {
        type,
        difficulty: f.difficulty,
        prompt: f.prompt,
        options:
          type === "Boolean" ? ["True", "False"] : lines(f.options || ""),
        key: lines(f.key || ""),
        model: f.model || "",
        explanation: f.explanation,
        marks: Number(f.marks),
      };
    } else {
      v.config = {
        kind: f.kind,
        title: f.title,
        description: f.description,
        instructions: f.instructions,
        minutes: Number(f.minutes),
        limit: Number(f.limit),
        pass: f.pass === "" ? null : Number(f.pass),
        shuffle: !!f.shuffle,
        mix: !!f.mix,
        keys: !!f.keys,
        extra: !!f.extra,
        total,
      };
      v.opens = new Date(f.opens).toISOString();
      v.ends = new Date(f.ends).toISOString();
      v.paper = paper.map(({ id, revision, marks }) => ({
        id,
        revision,
        marks: Number(marks),
      }));
    }
    if (await send(question ? "question" : "paper", v)) close();
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      <Scope {...{ scope: db.scope, selection, set }} />
      {question ? (
        <>
          <label>
            Question type
            <select value={type} onChange={(e) => choose(e.target.value)}>
              {["Single", "Multiple", "Boolean", "Short", "Descriptive"].map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Difficulty
            <select name="difficulty" defaultValue={body.difficulty}>
              {["Easy", "Medium", "Hard"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Question
            <textarea required name="prompt" defaultValue={body.prompt} />
          </label>
          {objective ? (
            <>
              {type !== "Boolean" && (
                <label>
                  Options · one per line
                  <textarea
                    name="options"
                    required
                    defaultValue={body.options?.join("\n")}
                  />
                </label>
              )}
              <label>
                Correct option text ·{" "}
                {type === "Boolean" ? "True or False" : "one per line"}
                <textarea
                  name="key"
                  required
                  defaultValue={body.key?.join("\n")}
                />
              </label>
            </>
          ) : (
            <label>
              Model answer
              <textarea name="model" defaultValue={body.model} />
            </label>
          )}
          <label>
            Explanation
            <textarea name="explanation" defaultValue={body.explanation} />
          </label>
          <label>
            Marks
            <input
              type="number"
              required
              min="1"
              name="marks"
              defaultValue={body.marks}
            />
          </label>
        </>
      ) : (
        <>
          <label>
            Type
            <select name="kind" defaultValue={config.kind}>
              <option>Quiz</option>
              <option>Exam</option>
            </select>
          </label>
          {["title", "description", "instructions"].map((k) => (
            <label key={k}>
              {k}
              <textarea name={k} required defaultValue={config[k]} />
            </label>
          ))}
          <div className="task-grid">
            {["opens", "ends"].map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  type="datetime-local"
                  required
                  defaultValue={local(item?.[k])}
                />
              </label>
            ))}
            {Object.entries({
              minutes: "Duration in minutes",
              limit: "Maximum attempts",
              pass: "Passing marks (required for Exam)",
            }).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  type="number"
                  required={k !== "pass"}
                  min={k === "pass" ? 0 : 1}
                  name={k}
                  defaultValue={config[k] ?? ""}
                />
              </label>
            ))}
          </div>
          {Object.entries({
            shuffle: "Shuffle questions",
            mix: "Shuffle options",
            keys: "Include answer keys after closure and release",
            extra: "Permit Faculty-authorized extra attempts",
          }).map(([k, label]) => (
            <label key={k}>
              <input name={k} type="checkbox" defaultChecked={config[k]} />
              {label}
            </label>
          ))}
          <h3>Question paper · {total} marks</h3>
          {paper.map((q, i) => (
            <div className="task-note" key={q.id}>
              {i + 1}. {q.prompt}
              <label>
                Marks
                <input
                  type="number"
                  min="1"
                  required
                  value={q.marks}
                  onChange={(e) =>
                    update(
                      paper.map((x) =>
                        x === q ? { ...x, marks: e.target.value } : x,
                      ),
                    )
                  }
                />
              </label>
              <div className="task-actions">
                <button type="button" disabled={!i} onClick={() => move(i, -1)}>
                  ↑ Up
                </button>
                <button
                  type="button"
                  disabled={i === paper.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓ Down
                </button>
                <button
                  type="button"
                  onClick={() => update(paper.filter((x) => x !== q))}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <label>
            Add from question bank
            <select
              value=""
              onChange={(e) => {
                const q = db.bank.find((x) => x.id === e.target.value);
                if (q)
                  update([
                    ...paper,
                    { ...q.body, id: q.id, revision: q.revision },
                  ]);
              }}
            >
              <option value="">Choose question</option>
              {db.bank
                .filter(
                  (q) =>
                    !q.archived &&
                    q.subject_id === selection?.subject_id &&
                    (!q.batch_id || q.batch_id === selection?.batch_id) &&
                    (!selection.module_id ||
                      q.module_id === selection.module_id) &&
                    (!selection.topic_id ||
                      q.topic_id === selection.topic_id) &&
                    !paper.some((x) => x.id === q.id),
                )
                .map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.body.prompt}
                  </option>
                ))}
            </select>
          </label>
          <p>
            Create new questions in the bank before selecting them. Replace
            outdated revisions before saving.
          </p>
        </>
      )}
      <button className="btn">
        {question ? "Save question" : "Save draft"}
      </button>
      <button type="button" onClick={close}>
        Cancel
      </button>
    </form>
  );
}
