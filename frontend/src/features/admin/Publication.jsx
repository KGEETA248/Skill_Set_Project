import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CircleCheck, CircleAlert } from "lucide-react";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
import { useSave } from "./Controls";

function corrections(course, db) {
  const edit = "/admin/courses/" + course.id + "/edit";
  const syllabus = "/admin/subjects?course=" + course.id;
  const subjects = db.subjects.filter(
    (s) => s.course_id === course.id && !s.archived,
  );
  const mod = db.modules.find(
    (m) => !m.archived && subjects.some((s) => s.id === m.subject_id),
  );
  const subjectId = mod?.subject_id || subjects[0]?.id;
  const modules = subjectId ? syllabus + "&subject=" + subjectId : syllabus;
  return {
    category: ["Manage categories", "/admin/categories"],
    price: ["Edit pricing", edit + "#pricing"],
    criteria: ["Edit criteria", edit + "#criteria"],
    subject: ["Add subject", syllabus],
    module: ["Manage modules", modules],
    topic: ["Manage topics", mod ? modules + "&module=" + mod.id : modules],
  };
}
export default function Publication({ course, db }) {
  const { user } = useSession();
  const path = "courses/" + course.id;
  const { busy, save, notice } = useSave();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["private", user.id, path, "readiness"],
    queryFn: () => account("/admin/" + path + "/readiness"),
    retry: false,
    refetchOnMount: "always",
  });
  const fixes = corrections(course, db);
  const eligible = ["DRAFT", "UNPUBLISHED"].includes(course.status);
  const ready = data?.ready && !error && !isFetching;
  const passed = data?.checks.filter((item) => item.passed).length;
  return (
    <section className="card pad stack" aria-labelledby="readiness-title">
      <div className="row">
        <h2 id="readiness-title">Course publication readiness checklist</h2>
        <button
          type="button"
          className="textlink"
          disabled={busy || isFetching}
          onClick={() => refetch()}
        >
          Refresh checklist
        </button>
      </div>
      <p role="status" id="publication-summary">
        {isFetching
          ? "Checking publication requirements…"
          : error
            ? "Could not check readiness. Refresh the checklist before publishing."
            : data
              ? passed +
                " of " +
                data.checks.length +
                " requirements met" +
                (ready && eligible ? " · Ready to publish" : "")
              : null}
      </p>
      {data && !error && (
        <ul className="divide-y divide-slate-200">
          {data.checks.map((item) => {
            const [label, to] = fixes[item.key];
            return (
              <li key={item.key} className="row py-3">
                <div className="min-w-0">
                  <div className="icon-label">
                    {item.passed ? (
                      <CircleCheck
                        aria-hidden="true"
                        className="text-emerald-700"
                      />
                    ) : (
                      <CircleAlert
                        aria-hidden="true"
                        className="text-orange-800"
                      />
                    )}
                    <strong>{item.label}</strong>
                    <span
                      className={
                        item.passed ? "text-emerald-800" : "text-orange-900"
                      }
                    >
                      {item.passed ? "Met" : "Missing"}
                    </span>
                  </div>
                  {!item.passed && <p>{item.hint}</p>}
                </div>
                {!item.passed && eligible && (
                  <Link className="textlink" to={to}>
                    {label} →
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {eligible && (
        <button
          type="button"
          className="btn disabled:opacity-50"
          aria-describedby="publication-summary"
          disabled={!ready || busy}
          onClick={() =>
            save(path + "/publish", {}, "POST", "Publish this course?")
          }
        >
          {busy ? "Publishing…" : "Publish"}
        </button>
      )}
      {notice}
    </section>
  );
}
