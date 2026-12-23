import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Syllabus } from "../../components/ui";
import {
  Action,
  Fields,
  Form,
  Table,
  description,
  lookup,
  number,
  payload,
  titleField,
  useSave,
} from "./Controls";
function children(items, key, id) {
  return items.filter((x) => !x.archived && x[key] === id);
}
export function SyllabusPreview({ db, id }) {
  const list = children(db.subjects, "course_id", id).map((s) => ({
    ...s,
    modules: children(db.modules, "subject_id", s.id).map((m) => ({
      ...m,
      topics: children(db.topics, "module_id", m.id),
    })),
  }));
  return <Syllabus subjects={list} />;
}
function Level({ rows, parent, kind, title, select, selected }) {
  const [draft, set] = useState({ position: rows.length + 1 });
  const { busy, save, notice } = useSave();
  const fields = [
    titleField,
    ...(kind === "subjects" ? [["code", "Subject code"]] : []),
    number("position", "Display order", 1),
    description,
  ];
  async function submit() {
    const result = await save(
      draft.id ? kind + "/" + draft.id : parent + "/" + kind,
      payload(fields, draft),
      draft.id ? "PATCH" : "POST",
      "Save this " + title + "? Published changes are visible immediately.",
    );
    if (result) {
      set({ position: rows.length + (draft.id ? 1 : 2) });
      select?.(result.id);
    }
  }
  return (
    <section className="stack">
      <h2>{title}s</h2>
      <Form
        busy={busy}
        notice={notice}
        label={(draft.id ? "Save " : "Add ") + title}
        onSubmit={submit}
      >
        <Fields fields={fields} value={draft} set={set} />
        {draft.id && (
          <button
            type="button"
            className="textlink"
            onClick={() => set({ position: rows.length + 1 })}
          >
            Cancel edit
          </button>
        )}
      </Form>
      <Table
        rows={rows}
        placeholder={"Search " + kind}
        columns={{
          Order: (r) => r.position,
          [title]: (r) => (
            <>
              {r.code} {r.name}
              {r.id === selected && <small> · Selected</small>}
            </>
          ),
          Actions: (r) => (
            <div className="actions">
              {select && (
                <button className="textlink" onClick={() => select(r.id)}>
                  Manage {kind === "subjects" ? "modules" : "topics"}
                </button>
              )}
              <button className="textlink" onClick={() => set(r)}>
                Edit
              </button>
              <Action
                label="Archive"
                path={kind + "/" + r.id + "/archive"}
                confirm="Archive this item and hide its descendants? Subject-level allocations will close when a subject is archived."
                after={() => set({ position: rows.length })}
              />
            </div>
          ),
        }}
      />
    </section>
  );
}
export function Curriculum({ db }) {
  const [params, change] = useSearchParams();
  const id = params.get("course");
  const [sid, subject] = useState(params.get("subject") || ""),
    [mid, module] = useState(params.get("module") || "");
  const subjects = children(db.subjects, "course_id", id),
    s = lookup(subjects, sid);
  const modules = children(db.modules, "subject_id", s?.id),
    m = lookup(modules, mid);
  return (
    <>
      <h1>Subjects and curriculum</h1>
      <label>
        Course
        <select
          value={id || ""}
          onChange={(e) => {
            subject("");
            module("");
            change({ course: e.target.value });
          }}
        >
          <option value="">Choose a course</option>
          {db.courses
            .filter((c) => c.status !== "ARCHIVED")
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
        </select>
      </label>
      {id && lookup(db.courses, id)?.status !== "ARCHIVED" && (
        <>
          <Level
            key={id}
            rows={subjects}
            kind="subjects"
            title="Subject"
            parent={"courses/" + id}
            select={(v) => {
              subject(v);
              module("");
            }}
            selected={sid}
          />
          {s && (
            <>
              <h3>{s.name}</h3>
              <Level
                key={s.id}
                rows={modules}
                kind="modules"
                title="Module"
                parent={"subjects/" + s.id}
                select={module}
                selected={mid}
              />
            </>
          )}
          {m && (
            <>
              <h3>{m.name}</h3>
              <Level
                key={m.id}
                rows={children(db.topics, "module_id", m.id)}
                kind="topics"
                title="Topic"
                parent={"modules/" + m.id}
              />
            </>
          )}
          <h2>Syllabus preview</h2>
          <SyllabusPreview db={db} id={id} />
        </>
      )}
    </>
  );
}
