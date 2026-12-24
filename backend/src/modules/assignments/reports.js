import { pool } from "../../config/database.js";
import { parse, options, tasks, roster, activity } from "./policy.js";
import { z } from "zod";

const page = z.coerce.number().int().min(1).max(100000).default(1);
export function slice(rows, req) {
  const start = (parse(page, req.query.page) - 1) * 15;
  return { items: rows.slice(start, start + 15), total: rows.length };
}
function metrics(rows) {
  const awaiting = rows.filter((r) => r.state === "Awaiting evaluation").length;
  const evaluated = rows.filter((r) => r.state === "Evaluated").length;
  const eligible = rows.filter((r) => r.eligible);
  return {
    eligible: eligible.length,
    submitted: rows.filter((r) => r.work_id).length,
    pending: eligible.filter((r) => !r.work_id).length,
    missing: eligible.filter((r) => r.state === "Missing").length,
    late: rows.filter((r) => r.late).length,
    awaiting,
    evaluated,
    requests: rows.filter((r) => r.revised_due).length,
    completion: eligible.length
      ? Math.round(
          (100 * eligible.filter((r) => r.work_id).length) / eligible.length,
        ) + "%"
      : "—",
  };
}
export function matches(r, v) {
  const search = [r.student, r.student_id].join(" ").toLowerCase();
  return (
    (!v.student || search.includes(String(v.student).toLowerCase())) &&
    (!v.group || r.allocated_batch === v.group) &&
    (!v.state || (v.state === "Late" ? r.late : r.state === v.state))
  );
}
const distinct = (values) => [...new Set(values.filter(Boolean))].sort();
export const batches = (rows) => distinct(rows.map((r) => r.allocated_batch));
function groups(list, rows) {
  return Object.fromEntries(
    ["course", "subject", "batch", "faculty"].map((k) => {
      const result = new Map();
      for (const a of list) {
        const key = a[k + "_id"] || "all";
        if (!result.has(key))
          result.set(key, {
            label:
              (["batch", "subject"].includes(k) && a[k]
                ? a.course + " / "
                : "") + (a[k] || "Course-wide"),
            ids: new Set(),
          });
        result.get(key).ids.add(a.id);
      }
      return [
        k,
        [...result.values()].map(({ label, ids }) => ({
          label,
          count: ids.size,
          ...metrics(rows.filter((r) => ids.has(r.assignment_id))),
        })),
      ];
    }),
  );
}
function csv(res, rows) {
  const keys = [
    "title",
    "course",
    "subject",
    "batch",
    "faculty",
    "student",
    "student_id",
    "allocated_batch",
    "state",
    "version",
    "deadline",
    "submitted_at",
    "late",
    "marks",
    "maximum",
  ];
  function cell(v) {
    const raw = v instanceof Date ? v.toISOString() : String(v ?? "");
    return (
      '"' +
      (/^[\s]*[=+@-]/.test(raw) ? "'" : "") +
      raw.replaceAll('"', '""') +
      '"'
    );
  }
  res
    .attachment("assignment-report.csv")
    .type("text/csv")
    .send(
      [
        keys.join(","),
        ...rows.map((r) => keys.map((k) => cell(r[k])).join(",")),
      ].join("\r\n"),
    );
}
export async function report(req, res) {
  const list = await tasks(pool, req.user);
  const rows = await roster(pool, req.user);
  const lookup = new Map(list.map((a) => [a.id, a]));
  const result = rows
    .filter((r) => lookup.has(r.assignment_id) && matches(r, req.query))
    .map((r) => {
      const a = lookup.get(r.assignment_id);
      return {
        ...r,
        title: a.title,
        course: a.course,
        subject: a.subject,
        batch: a.batch || "Course-wide",
        faculty: a.faculty,
        maximum: a.maximum,
      };
    });
  if (req.params.format === "csv") return csv(res, result);
  res.json({
    data: {
      ...slice(result, req),
      groups: groups(list, rows),
      batches: batches(rows),
    },
  });
}
export async function listing(req, res) {
  const user = req.user,
    v = req.query,
    student = user.role === "STUDENT";
  const list = await tasks(pool, user);
  const rows = await roster(pool, user);
  const all = list
    .map((a) => {
      const entries = rows.filter((r) => r.assignment_id === a.id);
      const me = student ? entries[0] : null;
      const deadline = me?.deadline || a.due_at;
      const clock =
        a.status === "CLOSED"
          ? "Closed"
          : a.available_at > a.server_now
            ? "Scheduled"
            : deadline < a.server_now
              ? "Past due"
              : "Upcoming";
      return {
        ...a,
        batch: a.batch || "Course-wide",
        deadline,
        clock,
        me,
        counts: metrics(entries),
      };
    })
    .filter((a) => !student || a.me);
  const filters = ["course", "subject", "batch", "faculty", "status", "clock"];
  const matches = all.filter(
    (a) =>
      (!v.q || a.title.toLowerCase().includes(String(v.q).toLowerCase())) &&
      filters.every((k) => !v[k] || a[k] === v[k]) &&
      (!v.state || a.me?.state === v.state),
  );
  matches.sort((a, b) =>
    v.sort === "recent"
      ? (b.assigned_at || b.created_at) - (a.assigned_at || a.created_at)
      : a.deadline - b.deadline,
  );
  const status = Object.fromEntries(
    ["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"].map((k) => [
      k,
      all.filter((a) => a.status === k).length,
    ]),
  );
  const summary = {
    assignments: all.length,
    ...(!student
      ? {
          ...status,
          "Eligible students": new Set(
            rows.filter((r) => r.eligible).map((r) => r.student_id),
          ).size,
        }
      : {}),
    ...metrics(rows),
    upcoming: all.filter(
      (a) =>
        a.clock === "Upcoming" &&
        a.status === "PUBLISHED" &&
        (!student || !a.me.work_id || a.me.revised_due),
    ).length,
  };
  if (student) {
    delete summary.eligible;
    summary.overdue = all.filter(
      (a) => a.deadline < a.server_now && (!a.me.work_id || a.me.revised_due),
    ).length;
  }
  const data = {
    summary,
    ...slice(matches, req),
    filters: Object.fromEntries(
      filters.map((k) => [k, distinct(all.map((a) => a[k]))]),
    ),
    recent: student
      ? all
          .filter((a) => a.me.released_at)
          .sort((a, b) => b.me.released_at - a.me.released_at)
          .slice(0, 5)
      : await activity(user),
  };
  if (user.role === "FACULTY") data.scope = await options(pool, user);
  res.json({ data });
}
