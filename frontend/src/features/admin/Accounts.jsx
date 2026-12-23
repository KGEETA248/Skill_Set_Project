import { Link } from "react-router-dom";
import { account } from "../../api/account";
import { AccountForm } from "../../components/AccountForm";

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
