import { useState } from "react";
import { Link } from "react-router-dom";
import { account } from "../../api/account";
import { AccountForm } from "../../components/AccountForm";
import { Records } from "../profile/Account";
export function CreateFaculty() {
  return (
    <section className="card pad stack">
      <h1>Create faculty account</h1>
      <p>
        Use a unique temporary password. Share it directly through a separate
        secure channel. Faculty must verify their email and replace this
        password after signing in.
      </p>
      <AccountForm
        fields={[
          "fullName",
          "email",
          "phone",
          "qualification",
          "experience",
          "specialization",
          "biography",
          "temporaryPassword",
        ]}
        label="Create faculty account"
        submit={async (values) =>
          (await account("/admin/faculty", values)).message
        }
      />
      <Link className="textlink" to="/admin/faculty">
        View faculty accounts
      </Link>
    </section>
  );
}
export function Accounts({ kind }) {
  const [busy, set] = useState(false);
  const [notice, show] = useState("");
  async function update(person, reload) {
    const status = person.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (
      !window.confirm(
        "Set " + person.fullName + " to " + status + " and revoke sessions?",
      )
    )
      return;
    set(true);
    try {
      const result = await account(
        "/admin/users/" + person.id + "/status",
        { status },
        "PATCH",
      );
      show(result.message);
      await reload();
    } catch (e) {
      show(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <>
      <h1>{kind === "faculty" ? "Faculty" : "Student"} accounts</h1>
      <p role="status">{notice}</p>
      <Records path={"/admin/" + kind}>
        {(rows, reload) => (
          <>
            <button className="textlink" onClick={() => reload()}>
              Refresh accounts
            </button>
            {!rows.length && <p>No accounts yet.</p>}
            {rows.map((person) => (
              <article key={person.id} className="card pad stack">
                <h3>{person.fullName}</h3>
                <p>{person.email}</p>
                <p>{person.accountId}</p>
                <b>{person.status}</b>
                {person.status !== "PENDING_VERIFICATION" && (
                  <button
                    className="btn secondary-action"
                    disabled={busy}
                    onClick={() => update(person, reload)}
                  >
                    {person.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                  </button>
                )}
              </article>
            ))}
          </>
        )}
      </Records>
    </>
  );
}
