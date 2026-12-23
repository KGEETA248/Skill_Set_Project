import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useSession } from "../../context/Session";
import { account, destination } from "../../api/account";
import { AccountForm } from "../../components/AccountForm";
import { useState, useEffect } from "react";
export const forms = {
  login: ["Sign in", ["email", "password"], "Login"],
  register: [
    "Student registration",
    [
      "fullName",
      "email",
      "phone",
      "password",
      "confirmPassword",
      "terms",
      "privacy",
    ],
    "Create student account",
  ],
  "forgot-password": ["Forgot password", ["email"], "Request reset link"],
  "resend-verification": [
    "Request verification",
    ["email"],
    "Request verification link",
  ],
  "verify-email": ["Verify email", [], "Verify my email"],
  "reset-password": [
    "Reset password",
    ["password", "confirmPassword"],
    "Save new password",
  ],
  "change-password": [
    "Change password",
    ["currentPassword", "password", "confirmPassword"],
    "Update password",
  ],
};
export function Logout() {
  const { logout } = useSession();
  const [error, set] = useState("");
  return (
    <>
      <button
        className="textlink"
        onClick={() => logout().catch((e) => set(e.message))}
      >
        Logout
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Auth({ mode }) {
  const { user, replace } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [token] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get("token"),
  );
  const [title, fields, label] = forms[mode];
  const needsToken = ["verify-email", "reset-password"].includes(mode);
  useEffect(() => {
    if (needsToken && location.hash)
      window.history.replaceState(window.history.state, "", location.pathname);
  }, [needsToken, location.hash, location.pathname]);
  if (user && ["login", "register"].includes(mode))
    return <Navigate replace to={destination(user)} />;
  async function submit(values) {
    const result = await account(
      "/auth/" + mode,
      needsToken ? { ...values, token } : values,
    );
    if (mode === "login" || mode === "change-password") {
      replace(result);
      navigate(destination(result), {
        replace: true,
        state: {
          message:
            mode === "login"
              ? "Signed in."
              : "Password updated. Other sessions were revoked.",
        },
      });
    } else if (needsToken) {
      if (mode === "reset-password") replace(null);
      navigate("/login", { replace: true, state: { message: result.message } });
    } else return result.message;
  }
  return (
    <section className="wrap section">
      <div className="account-box card pad stack">
        <h1>{title}</h1>
        {location.state?.message && (
          <p role="status">{location.state.message}</p>
        )}
        {user?.mustChange && (
          <p>
            Set a new password to continue. Use your current temporary password
            or the password you last reset.
          </p>
        )}
        {mode === "register" && (
          <p>
            Development accounts only. The policies are drafts. Verify your
            email before signing in.
          </p>
        )}
        {needsToken && !/^[0-9a-f]{64}$/.test(token || "") ? (
          <p className="error" role="alert">
            Missing or invalid link. Request a new link below.
          </p>
        ) : (
          <AccountForm
            fields={fields}
            submit={submit}
            label={label}
            login={mode === "login"}
          />
        )}
        {user ? (
          <Logout />
        ) : (
          <div className="stack">
            {mode !== "login" && (
              <Link className="textlink" to="/login">
                Back to login
              </Link>
            )}
            {mode === "login" && (
              <Link className="textlink" to="/register">
                Register as a student
              </Link>
            )}
            <Link className="textlink" to="/forgot-password">
              Forgot password?
            </Link>
            <Link className="textlink" to="/resend-verification">
              Resend verification
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
