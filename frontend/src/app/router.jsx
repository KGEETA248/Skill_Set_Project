import { Suspense, lazy } from "react";
const Exams = lazy(() =>
  import("../features/exams/Exams").then((m) => ({ default: m.Exams })),
);
const Communication = lazy(() => import("../features/communication/Hub"));
const Assignments = lazy(() =>
  import("../features/assignments/Assignments").then((m) => ({
    default: m.Assignments,
  })),
);
import { Library } from "../features/library/Library";
import { Studio } from "../features/learning/Studio";
import { Learn } from "../features/learning/Learn";
import { Checkout, Ledger } from "../features/payments/Payments";
import { Academic } from "../features/admin/Academic";
import { Directory } from "../features/admin/People";
import "../styles/academics.css";
import { SessionProvider } from "../context/Session";
import RequireAccess from "../routes/RequireAccess";
import { Auth, forms } from "../features/auth/Auth";
import Dashboard from "../layouts/Dashboard";
import { Welcome, Profile as MyProfile } from "../features/profile/Account";
import { CreateFaculty } from "../features/admin/Accounts";
import "../styles/account.css";
import { createBrowserRouter } from "react-router-dom";
import App from "./App";
import PublicLayout from "../layouts/PublicLayout";
import { Home, About } from "../features/public/Home";
import { Catalogue, Course, Sample } from "../features/courses/Courses";
import { Faculty, Profile } from "../features/faculty/Faculty";
import { Contact, FAQ, Notice } from "../features/public/Support";
import { Missing } from "../components/ui";
const Awards = lazy(() => import("../features/completion/Awards"));
const Verify = lazy(() =>
  import("../features/completion/Awards").then((m) => ({ default: m.Verify })),
);
const ReportsCentre = lazy(() => import("../features/analytics/Reports"));
export const router = createBrowserRouter([
  {
    path: "/verify-certificate",
    element: (
      <Suspense fallback="Loading…">
        <Verify />
      </Suspense>
    ),
  },
  { path: "/foundation", element: <App /> },
  {
    element: <SessionProvider />,
    errorElement: (
      <main className="wrap section">
        Unable to load this page. <a href="/">Return home</a>
      </main>
    ),
    children: [
      ...["ADMIN", "FACULTY", "STUDENT"].map((role) => ({
        element: <RequireAccess role={role} />,
        children: [
          {
            element: <Dashboard />,
            children: [
              ...[
                "notifications",
                "announcements",
                "doubts",
                "support",
                ...(role === "ADMIN"
                  ? ["communication", "communication-reports"]
                  : ["chat"]),
              ].flatMap((kind) =>
                ["", "/:id"].map((suffix) => ({
                  path: role.toLowerCase() + "/" + kind + suffix,
                  element: (
                    <Suspense fallback={<p>Loading…</p>}>
                      <Communication key={kind} kind={kind} />
                    </Suspense>
                  ),
                })),
              ),
              ...["", "/:id"].map((suffix) => ({
                path: role.toLowerCase() + "/assessments" + suffix,
                element: (
                  <Suspense fallback={<p>Loading assessments…</p>}>
                    <Exams key={suffix} />
                  </Suspense>
                ),
              })),
              {
                path: role.toLowerCase() + "/certificates",
                element: (
                  <Suspense fallback="Loading…">
                    <Awards />
                  </Suspense>
                ),
              },
              { path: role.toLowerCase() + "/dashboard", element: <Welcome /> },
              {
                path: role.toLowerCase() + "/reports",
                element: (
                  <Suspense fallback={<p>Loading reports…</p>}>
                    <ReportsCentre />
                  </Suspense>
                ),
              },
              { path: role.toLowerCase() + "/profile", element: <MyProfile /> },
              ...[
                "",
                "/:id",
                ...(role === "STUDENT"
                  ? []
                  : ["/reports", "/:id/submissions/:order"]),
              ].map((suffix) => ({
                path: role.toLowerCase() + "/assignments" + suffix,
                element: (
                  <Suspense fallback={<p>Loading assignments…</p>}>
                    <Assignments key={suffix} reports={suffix === "/reports"} />
                  </Suspense>
                ),
              })),
              ...["", "/:id", "/:id/read"].map((suffix) => ({
                path: role.toLowerCase() + "/library" + suffix,
                element: (
                  <Library key={suffix} reading={suffix.endsWith("/read")} />
                ),
              })),
              role === "STUDENT"
                ? { path: "student/learning/:order", element: <Learn /> }
                : {
                    path: role.toLowerCase() + "/learning",
                    element: <Studio faculty={role === "FACULTY"} />,
                  },
              ...(role === "STUDENT"
                ? [
                    { path: "student/checkout/:slug", element: <Checkout /> },
                    { path: "student/payments", element: <Ledger /> },
                    { path: "student/courses", element: <Ledger courses /> },
                  ]
                : []),
              ...(role === "ADMIN"
                ? [
                    { path: "admin/payments", element: <Ledger admin /> },
                    ...Object.entries({
                      categories: ["list"],
                      subjects: ["list"],
                      courses: ["list", "create", "detail", "edit"],
                      batches: ["list", "create", "detail", "edit"],
                      faculty: ["detail", "edit"],
                      students: ["detail"],
                    }).flatMap(([kind, modes]) =>
                      modes.map((mode) => ({
                        path:
                          "admin/" +
                          kind +
                          {
                            list: "",
                            create: "/create",
                            detail: "/:id",
                            edit: "/:id/edit",
                          }[mode],
                        element: (
                          <Academic key={kind + mode} kind={kind} mode={mode} />
                        ),
                      })),
                    ),
                    {
                      path: "admin/faculty/create",
                      element: <CreateFaculty />,
                    },
                    {
                      path: "admin/faculty",
                      element: <Directory key="faculty" kind="faculty" />,
                    },
                    {
                      path: "admin/students",
                      element: <Directory key="students" kind="students" />,
                    },
                  ]
                : []),
            ],
          },
        ],
      })),
      {
        path: "/",
        element: <PublicLayout />,
        errorElement: (
          <main className="wrap section">
            Unable to load this page.{" "}
            <a className="textlink" href="/">
              Return home
            </a>
          </main>
        ),
        children: [
          { index: true, element: <Home /> },
          { path: "about", element: <About /> },
          { path: "courses", element: <Catalogue /> },
          { path: "courses/:slug", element: <Course /> },
          { path: "samples/:slug", element: <Sample /> },
          { path: "courses/:slug/demo", element: <Sample /> },
          { path: "faculty", element: <Faculty /> },
          { path: "faculty/:id", element: <Profile /> },
          { path: "enquiry", element: <Contact key="enquiry" enquiry /> },
          { path: "contact", element: <Contact key="contact" /> },
          { path: "faq", element: <FAQ /> },
          ...Object.keys(forms)
            .filter((mode) => mode !== "change-password")
            .map((mode) => ({
              path: mode,
              element: <Auth key={mode} mode={mode} />,
            })),
          {
            element: <RequireAccess change />,
            children: [
              {
                path: "change-password",
                element: <Auth mode="change-password" />,
              },
            ],
          },
          ...["privacy", "terms", "refund-policy"].map((page) => ({
            path: page,
            element: <Notice page={page} />,
          })),
          { path: "*", element: <Missing /> },
        ],
      },
    ],
  },
]);
