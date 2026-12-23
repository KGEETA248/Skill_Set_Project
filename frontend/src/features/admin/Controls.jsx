import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { account } from "../../api/account";
import { SearchBar, Select } from "../../components/ui";
import { useSession } from "../../context/Session";
export function useSave() {
  const cache = useQueryClient();
  const { refresh } = useSession();
  const [busy, set] = useState(false);
  const [message, show] = useState("");
  const [error, report] = useState("");
  async function save(path, values = {}, method = "POST", confirmText) {
    if (busy || (confirmText && !window.confirm(confirmText))) return;
    set(true);
    report("");
    show("");
    try {
      const result = await account("/admin/" + path, values, method);
      await Promise.all(
        ["private", "catalogue"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      show(result.message);
      return result;
    } catch (e) {
      report(e.message);
      if (e.status === 409 && path.endsWith("/publish")) {
        await cache.invalidateQueries({ queryKey: ["private"] });
      }
      if (e.status === 401) refresh();
    } finally {
      set(false);
    }
  }
  return {
    busy,
    save,
    notice: (
      <>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="feedback" role="status">
            {message}
          </p>
        )}
      </>
    ),
  };
}
export function Action({ path, label, confirm, body, method, after }) {
  const { busy, save, notice } = useSave();
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="btn secondary-action"
        onClick={async () => {
          if (await save(path, body, method, confirm || label + "?")) after?.();
        }}
      >
        {busy ? "Saving…" : label}
      </button>
      {notice}
    </div>
  );
}
export function Table({
  rows,
  columns,
  filters = {},
  sorts = {},
  placeholder = "Search",
  search,
}) {
  const [query, set] = useState("");
  const [selected, choose] = useState({});
  const [sort, order] = useState("");
  const [index, go] = useState(0);
  const items = rows.filter(
    (r) =>
      String(search ? search(r) : Object.values(r).join(" "))
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      Object.entries(filters).every(
        ([key, fn]) => !selected[key] || fn(r) === selected[key],
      ),
  );
  if (sorts[sort]) items.sort(sorts[sort]);
  const last = Math.max(0, Math.ceil(items.length / 10) - 1),
    page = Math.min(index, last);
  return (
    <section className="stack">
      <SearchBar
        label={placeholder}
        value={query}
        onChange={(v) => {
          set(v);
          go(0);
        }}
      />
      <div className="admin-fields">
        {Object.entries(filters).map(([key, fn]) => (
          <Select
            key={key}
            label={key}
            options={[...new Set(rows.map(fn).filter(Boolean))].sort()}
            value={selected[key] || ""}
            onChange={(v) => {
              choose({ ...selected, [key]: v });
              go(0);
            }}
          />
        ))}
        {!!Object.keys(sorts).length && (
          <Select
            label="Sort by"
            options={Object.keys(sorts)}
            value={sort}
            onChange={(v) => {
              order(v);
              go(0);
            }}
          />
        )}
      </div>
      <div className="row">
        <small role="status">{items.length} records</small>
        <button
          className="textlink"
          onClick={() => {
            choose({});
            order("");
            set("");
            go(0);
          }}
        >
          Clear filters
        </button>
      </div>
      {items.length ? (
        <div className="admin-table">
          <table>
            <thead>
              <tr>
                {Object.keys(columns).map((key) => (
                  <th key={key} scope="col">
                    {key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.slice(page * 10, page * 10 + 10).map((r) => (
                <tr key={r.id}>
                  {Object.entries(columns).map(([key, render]) => (
                    <td key={key} data-label={key}>
                      {render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="panel">No records to display.</p>
      )}
      {last > 0 && (
        <div className="row">
          <button
            className="textlink"
            disabled={!page}
            onClick={() => go(page - 1)}
          >
            Previous
          </button>
          Page {page + 1} of {last + 1}
          <button
            className="textlink"
            disabled={page === last}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export function Fields({ value, set, fields }) {
  return (
    <div className="admin-fields">
      {fields.map(([key, label, type = "text", rules = {}]) => {
        const props = {
          name: key,
          required: type !== "checkbox",
          value: value[key] ?? "",
          onChange: (e) =>
            set({
              ...value,
              [key]: type === "checkbox" ? e.target.checked : e.target.value,
            }),
          ...rules,
        };
        if (type === "checkbox")
          return (
            <label className="consent" key={key}>
              <input {...props} type="checkbox" checked={!!value[key]} />
              {label}
            </label>
          );
        return (
          <label key={key} className={type === "area" ? "wide" : ""}>
            {label}
            {Array.isArray(type) ? (
              <select {...props}>
                <option value="">
                  {rules.required === false ? "None" : "Choose…"}
                </option>
                {type.map((x) => (
                  <option value={x.id ?? x} key={x.id ?? x}>
                    {x.name ?? x.title ?? x}
                  </option>
                ))}
              </select>
            ) : type === "area" ? (
              <textarea rows={3} maxLength={10000} {...props} />
            ) : (
              <input type={type} maxLength={200} {...props} />
            )}
          </label>
        );
      })}
    </div>
  );
}
export function payload(fields, value) {
  return Object.fromEntries(
    fields.map(([key, , type]) => [
      key,
      type === "number"
        ? Number(value[key])
        : type === "checkbox"
          ? !!value[key]
          : String(value[key] ?? "").trim(),
    ]),
  );
}
export function Form({ children, onSubmit, label, busy, notice }) {
  const [issue, set] = useState("");
  return (
    <form
      className="card pad stack"
      onSubmit={async (e) => {
        e.preventDefault();
        set("");
        try {
          await onSubmit();
        } catch (err) {
          set(err.message);
        }
      }}
    >
      <fieldset className="stack" disabled={busy}>
        {children}
      </fieldset>
      {issue && (
        <p className="error" role="alert">
          {issue}
        </p>
      )}
      {notice}
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
    </form>
  );
}
export function Badge({ value }) {
  return (
    <span className="status-tag" data-status={value}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
export const link = (kind, id) => "/admin/" + kind + "/" + id;
export const slugField = [
  "slug",
  "Unique slug",
  "text",
  {
    pattern: "[a-z0-9]+(-[a-z0-9]+)*",
    title: "Lowercase letters, numbers and hyphens",
  },
];
export const description = ["description", "Description", "area"];
export const titleField = ["name", "Name"];
export const number = (key, label, min = 0, max = 2147483647) => [
  key,
  label,
  "number",
  { min, max, step: 1 },
];
export const lookup = (items, id) => items.find((x) => x.id === id);
