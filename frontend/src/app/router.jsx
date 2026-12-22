import { createBrowserRouter } from "react-router-dom";
import App from "./App.jsx";
export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    errorElement: (
      <main className="p-10">
        Unable to display this page.{" "}
        <a className="underline" href="/">
          Return home
        </a>
      </main>
    ),
  },
]);
