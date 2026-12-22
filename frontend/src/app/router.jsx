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
      ...["privacy", "terms", "refund-policy", "login", "register"].map(
        (page) => ({ path: page, element: <Notice page={page} /> }),
      ),
      { path: "*", element: <Missing /> },
    ],
  },
]);
