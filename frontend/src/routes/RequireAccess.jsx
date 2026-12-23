import { Navigate, Outlet } from "react-router-dom";
import { useSession } from "../context/Session";
import { Page } from "../components/ui";
import { destination } from "../api/account";
export default function RequireAccess({ role, change = false }) {
  const { user, error, loading, refresh } = useSession();
  if (loading)
    return (
      <p role="status" className="wrap section">
        Checking your session…
      </p>
    );
  if (error)
    return (
      <Page title="Account service unavailable">
        <p role="alert">{error.message}</p>
        <button className="btn" onClick={() => refresh()}>
          Retry
        </button>
      </Page>
    );
  if (!user)
    return (
      <Navigate
        replace
        to="/login"
        state={{ message: "Session expired or sign-in required." }}
      />
    );
  if ((user.mustChange && !change) || (role && role !== user.role))
    return <Navigate replace to={destination(user)} />;
  return <Outlet />;
}
