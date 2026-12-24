import { lazy, Suspense } from "react";
const Insights = lazy(() => import("../analytics/Reports"));
import { Syllabus } from "../../components/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { account, dashboard } from "../../api/account";
import { useSession } from "../../context/Session";
import { AccountForm } from "../../components/AccountForm";
import { useEffect } from "react";
export function Records({ path, children }) {
  const { user, refresh } = useSession();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["private", user.id, path],
    queryFn: () => account(path),
    retry: false,
  });
  useEffect(() => {
    if (error?.status === 401 || error?.status === 403) refresh();
  }, [error, refresh]);
  if (isPending) return <p role="status">Loading account…</p>;
  if (error)
    return (
      <p role="alert">
        {error.message}{" "}
        <button className="textlink" onClick={() => refetch()}>
          Retry
        </button>
      </p>
    );
  return children(data, refetch);
}
function Identifier({ person }) {
  return (
    <p>
      {person.studentId
        ? "Student ID"
        : person.facultyId
          ? "Faculty ID"
          : "Account ID"}{" "}
      · {person.studentId || person.facultyId || person.id}
    </p>
  );
}
export function Welcome() {
  const { user } = useSession();
  return (
    <>
      <Records path={dashboard(user)}>
        {(person) => (
          <section className="panel stack">
            <h1>Welcome, {person.fullName}</h1>
            <Identifier person={person} />
            <p>{person.email}</p>
            {person.role === "ADMIN" && (
              <Link className="btn" to="/admin/faculty/create">
                Create faculty account
              </Link>
            )}
            {person.role === "STUDENT" && (
              <Link className="btn" to="/courses">
                Explore Courses
              </Link>
            )}
            <Link
              className="textlink"
              to={"/" + person.role.toLowerCase() + "/profile"}
            >
              Manage my profile →
            </Link>
          </section>
        )}
      </Records>
      <Suspense fallback={<p>Loading dashboard…</p>}>
        <Insights dashboard />
      </Suspense>
      {user.role === "FACULTY" && (
        <Records path="/faculty/scope">
          {(rows) => (
            <section className="stack">
              <h2>My teaching scope</h2>
              {!rows.length && <p>No current assignments.</p>}
              {rows.map((r, i) => (
                <article className="card pad stack" key={i}>
                  <h3>{r.title}</h3>
                  {r.batch && (
                    <p>
                      {r.batch} · {r.status} · {r.starts} to {r.ends}
                    </p>
                  )}
                  <Syllabus subjects={r.subjects} />
                </article>
              ))}
            </section>
          )}
        </Records>
      )}
    </>
  );
}
export function Profile() {
  const { user, refresh } = useSession();
  return (
    <Records path="/me/profile">
      {(person, reload) => (
        <div className="card pad stack">
          <h1>My profile</h1>
          <Identifier person={person} />
          <p>
            {person.email} · {person.role}
          </p>
          {person.role === "FACULTY" && (
            <section>
              <h3>{person.specialization}</h3>
              <p>
                {person.qualification} · {person.experience} years
              </p>
              <p>{person.biography}</p>
            </section>
          )}
          <AccountForm
            initial={person}
            fields={
              user.role === "ADMIN" ? ["fullName"] : ["fullName", "phone"]
            }
            label="Save changes"
            submit={async (values) => {
              const result = await account("/me/profile", values, "PATCH");
              await Promise.all([refresh(), reload()]);
              return result.message;
            }}
          />
          <Link className="textlink" to="/change-password">
            Change password
          </Link>
        </div>
      )}
    </Records>
  );
}
