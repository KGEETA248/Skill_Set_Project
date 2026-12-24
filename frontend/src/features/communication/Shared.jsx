import { useSession } from "../../context/Session";
import { Upload, Preview, when } from "../learning/Files";
import { root } from "./Bell";
export const priorities = ["NORMAL", "HIGH", "URGENT"];
export const date = (s) => (s ? new Date(s).toISOString() : null);
export function local(s) {
  if (!s) return "";
  const d = new Date(s);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export const scope = (x) =>
  [x.course, x.subject, x.module, x.topic, x.lecture, x.batch]
    .filter(Boolean)
    .join(" / ");
export const pathFor = (u, kind) => "/" + u.role.toLowerCase() + "/" + kind;
export const queryString = (obj) =>
  "?" +
  new URLSearchParams(
    Object.entries(obj).filter(([, v]) => v != null && v !== ""),
  );
export function State({ query }) {
  return query.isError ? (
    <p role="alert">
      {query.error.message}{" "}
      <button className="textlink" onClick={() => query.refetch()}>
        Retry
      </button>
    </p>
  ) : (
    <p role="status">Loading…</p>
  );
}
export function Pager({ page, more, set }) {
  return page > 0 || more ? (
    <div className="row">
      <button disabled={!page} onClick={() => set(page - 1)}>
        ← Previous
      </button>
      Page {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        Next →
      </button>
    </div>
  ) : null;
}
export function Select({ label, options, empty = "All", ...props }) {
  return (
    <label>
      {label}
      <select {...props}>
        {empty !== null && <option value="">{empty}</option>}
        {options.map((x) => (
          <option key={x.id ?? x} value={x.id ?? x}>
            {x.name ?? x}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Filters({
  fields = {},
  update,
  values,
  dates = false,
  search = true,
}) {
  return (
    <form
      className="admin-fields"
      onSubmit={(e) => {
        e.preventDefault();
        update(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {search && (
        <label>
          Search
          <input
            type="search"
            name="q"
            defaultValue={values.q}
            maxLength={100}
          />
        </label>
      )}
      {Object.entries(fields).map(([key, opts]) => (
        <Select
          key={key}
          label={key[0].toUpperCase() + key.slice(1)}
          options={opts}
          name={key}
          defaultValue={values[key]}
        />
      ))}
      {dates &&
        ["from", "to"].map((key) => (
          <label key={key}>
            {key} · UTC
            <input type="date" name={key} defaultValue={values[key]} />
          </label>
        ))}
      <button className="btn">Apply filters</button>
    </form>
  );
}
export function Attachment({ item }) {
  return item.file_id ? (
    <Preview
      path={root + "/files"}
      item={{ ...item, id: item.file_id, downloadable: true }}
    />
  ) : null;
}
export function Attach({ limit, file, set, pending }) {
  const { user } = useSession();
  return file ? (
    <div className="feedback">
      {file.name} · Scan passed{" "}
      <button type="button" onClick={() => set(null)}>
        Remove
      </button>
    </div>
  ) : (
    <Upload
      item={{ id: user.id }}
      path={root + "/uploads"}
      slot="files"
      limit={limit}
      onScanned={set}
      assignment={{ extensions: ".pdf,.txt,.png,.jpg,.jpeg,.docx", pending }}
    />
  );
}
export function ScopePicker({ options, kind, value, set }) {
  const { scopes, tree } = options;
  const academic = ["chat", "doubts"].includes(kind);
  const paths = scopes
    .filter((x) => !academic || x.subject_id)
    .filter((x) => kind !== "chat" || x.contacts?.length);
  const index = paths.findIndex((x) =>
    ["course_id", "subject_id", "batch_id"].every(
      (k) => x[k] === (value[k] || null),
    ),
  );
  const modules = tree.filter((x) => x.subject_id === value.subject_id);
  const topics = modules.filter((x) => x.module_id === value.module_id);
  const lectures = topics.filter(
    (x) =>
      x.topic_id === value.topic_id &&
      (!x.batch_id || x.batch_id === value.batch_id),
  );
  const field = (label, key, items, reset = {}) => (
    <Select
      label={label}
      empty="Optional"
      value={value[key + "_id"] || ""}
      options={distinct(items, key)}
      onChange={(e) =>
        set({ ...value, [key + "_id"]: e.target.value || null, ...reset })
      }
    />
  );
  return (
    <div className="stack">
      <Select
        label="Course / subject / batch"
        empty="Choose academic scope"
        value={index < 0 ? "" : String(index)}
        options={paths.map((x, i) => ({
          id: String(i),
          name: scope(x) + (x.batch ? "" : " · Course-wide"),
        }))}
        onChange={(e) => {
          const x = paths[e.target.value];
          set(
            x
              ? {
                  course_id: x.course_id,
                  subject_id: x.subject_id,
                  batch_id: x.batch_id,
                }
              : {},
          );
        }}
      />
      {!paths.length && <small>No eligible academic scope available.</small>}
      {kind === "chat" && index >= 0 && (
        <Select
          label="Faculty"
          empty="Choose contact"
          options={paths[index].contacts}
          value={value.faculty_id || ""}
          onChange={(e) => set({ ...value, faculty_id: e.target.value })}
        />
      )}
      {kind === "doubts" && index >= 0 && (
        <>
          {field("Module", "module", modules, {
            topic_id: null,
            lecture_id: null,
          })}
          {value.module_id &&
            field("Topic", "topic", topics, { lecture_id: null })}
          {value.topic_id && field("Recorded lecture", "lecture", lectures)}
          <Select
            label="Visibility"
            value={value.visibility || "PRIVATE"}
            options={[
              { id: "PRIVATE", name: "Only me, assigned Faculty and Admin" },
              {
                id: value.batch_id ? "BATCH" : "COURSE",
                name: value.batch_id
                  ? "Share with allocated batch"
                  : "Share with enrolled course",
              },
            ]}
            empty={null}
            onChange={(e) => set({ ...value, visibility: e.target.value })}
          />
        </>
      )}
    </div>
  );
}
export function distinct(items, key) {
  return [
    ...new Map(
      items
        .filter((x) => x[key + "_id"])
        .map((x) => [x[key + "_id"], { id: x[key + "_id"], name: x[key] }]),
    ).values(),
  ];
}
export function Header({ item }) {
  const { user } = useSession();
  return (
    <div className="stack">
      <div>
        <span data-status={item.status} className="status-tag">
          {item.status.replaceAll("_", " ")}
        </span>{" "}
        {item.priority} {item.category}{" "}
        {item.reference && "· #" + item.reference}{" "}
        {item.kind === "doubts" && item.visibility}{" "}
        {item.unread > 0 && <b>● {item.unread} unread</b>}
      </div>
      <h3>
        {item.kind === "chat"
          ? user.role === "STUDENT"
            ? item.faculty
            : item.owner
          : item.title}
      </h3>
      <small>
        {scope(item)}{" "}
        {item.kind !== "chat" && " · " + item.owner + " · " + item.owner_role} ·
        Updated {when(item.updated_at)}
      </small>
    </div>
  );
}
