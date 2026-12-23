import { SessionProvider } from "../context/Session";
import RequireAccess from "../routes/RequireAccess";
import { Auth, forms } from "../features/auth/Auth";
import Dashboard from "../layouts/Dashboard";
import { Welcome, Profile as MyProfile } from "../features/profile/Account";
import { Accounts, CreateFaculty } from "../features/admin/Accounts";
import "../styles/account.css";
import { createBrowserRouter } from "react-router-dom";
import App from "./App";
import PublicLayout from "../layouts/PublicLayout";
import { Home, About } from "../features/public/Home";
import { Catalogue, Course } from "../features/courses/Courses";
import { Faculty, Profile } from "../features/faculty/Faculty";
import { Contact, FAQ, Notice } from "../features/public/Support";
import { Missing } from "../components/ui";
export const router = createBrowserRouter([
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
              { path: role.toLowerCase() + "/dashboard", element: <Welcome /> },
              { path: role.toLowerCase() + "/profile", element: <MyProfile /> },
              ...(role === "ADMIN"
                ? [
                    {
                      path: "admin/faculty/create",
                      element: <CreateFaculty />,
                    },
                    {
                      path: "admin/faculty",
                      element: <Accounts key="faculty" kind="faculty" />,
                    },
                    {
                      path: "admin/students",
                      element: <Accounts key="students" kind="students" />,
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
          { path: "courses/:slug/demo", element: <Course preview /> },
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
