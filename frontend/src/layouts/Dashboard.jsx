import { Bell, CommunicationLinks } from "../features/communication/Bell";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSession } from "../context/Session";
import { dashboard } from "../api/account";
import { Logout } from "../features/auth/Auth";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
const planned = {
  ADMIN: "Settings",
  FACULTY: "My Students",
  STUDENT: "Bookmarks",
};
export default function Dashboard() {
  const { user } = useSession();
  const { pathname, state } = useLocation();
  const [open, set] = useState(false);
  const profile = "/" + user.role.toLowerCase() + "/profile";
  useEffect(() => {
    document.title = "Skill Set · " + user.role;
    set(false);
    document.getElementById("private")?.focus();
  }, [pathname]);
  return (
    <div className="workspace">
      <aside className={open ? "rail expanded" : "rail"}>
        <div className="row">
          <Link to="/" className="brand">
            <span className="mark" />
            Skill Set
          </Link>
          <button
            className="rail-menu"
            aria-controls="role-links"
            aria-expanded={open}
            aria-label="Dashboard navigation"
            onClick={() => set(!open)}
          >
            <Menu />
          </button>
        </div>
        <div
          id="role-links"
          className="stack"
          role="navigation"
          aria-label="Account navigation"
        >
          <NavLink to={dashboard(user)}>Dashboard</NavLink>
          <NavLink to={profile}>My profile</NavLink>
          <Link to="/change-password">Change password</Link>
          {user.role === "ADMIN" && (
            <>
              <NavLink to="/admin/payments">Payments</NavLink>
              <NavLink to="/admin/categories">Categories</NavLink>
              <NavLink to="/admin/courses">Courses</NavLink>
              <NavLink to="/admin/subjects">Subjects & curriculum</NavLink>
              <NavLink to="/admin/batches">Batches</NavLink>
              <NavLink to="/admin/faculty/create">Create faculty</NavLink>
              <NavLink to="/admin/faculty" end>
                Faculty accounts
              </NavLink>
              <NavLink to="/admin/students">Student accounts</NavLink>
            </>
          )}
          {user.role === "STUDENT" && (
            <>
              <Link to="/courses">Explore Courses</Link>
              <NavLink to="/student/courses">My Courses</NavLink>
              <NavLink to="/student/payments">Payment History</NavLink>
            </>
          )}
          {user.role !== "STUDENT" && (
            <NavLink to={"/" + user.role.toLowerCase() + "/learning"}>
              {user.role === "ADMIN" ? "Learning Content" : "Teaching Studio"}
            </NavLink>
          )}
          <NavLink to={"/" + user.role.toLowerCase() + "/library"}>
            Digital Library
          </NavLink>
          <NavLink to={"/" + user.role.toLowerCase() + "/assignments"}>
            Assignments
          </NavLink>
          <NavLink to={"/" + user.role.toLowerCase() + "/assessments"}>
            Quizzes and Examinations
          </NavLink>
          <NavLink to={"/" + user.role.toLowerCase() + "/certificates"}>
            {user.role === "STUDENT" ? "My Certificates" : "Course completion"}
          </NavLink>
          <NavLink to={"/" + user.role.toLowerCase() + "/reports"}>
            Reports Centre
          </NavLink>
          <CommunicationLinks />
          <Logout />
          <details>
            <summary>Pending modules</summary>
            <ul>
              {planned[user.role].split("|").map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
        </div>
      </aside>
      <main id="private" tabIndex={-1} className="stack">
        <div className="row">
          <small>{user.role} · Skill Set</small>
          <Bell key={"alerts" + pathname} />
          <details key={pathname}>
            <summary>{user.fullName}</summary>
            <div className="stack">
              <Link to={profile}>My profile</Link>
              <Link to="/change-password">Change password</Link>
              <Logout />
            </div>
          </details>
        </div>
        {state?.message && <p role="status">{state.message}</p>}
        <Outlet key={user.id} />
      </main>
    </div>
  );
}
