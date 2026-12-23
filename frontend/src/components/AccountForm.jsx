import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useSession } from "../context/Session";
const labels = {
  fullName: "Full name",
  email: "Email address",
  phone: "Phone number",
  password: "Password",
  confirmPassword: "Confirm password",
  currentPassword: "Current password",
  temporaryPassword: "Temporary password",
  terms: "I accept the Terms and Conditions",
  privacy: "I accept the Privacy Policy",
  qualification: "Qualification",
  experience: "Experience in years",
  specialization: "Specialization",
  biography: "Professional biography (optional)",
};
function Field({ name, initial, login }) {
  const [visible, set] = useState(false);
  const secret = /password/i.test(name);
  const checkbox = ["terms", "privacy"].includes(name);
  const current = login || name === "currentPassword";
  const type =
    secret && !visible
      ? "password"
      : checkbox
        ? "checkbox"
        : { email: "email", phone: "tel", experience: "number" }[name] ||
          "text";
  const props = {
    id: name,
    name,
    required: name !== "biography",
    defaultValue: initial ?? "",
    maxLength: secret
      ? 128
      : name === "biography"
        ? 2000
        : name === "email"
          ? 254
          : 120,
    minLength: secret
      ? current
        ? 1
        : 15
      : ["fullName", "qualification", "specialization"].includes(name)
        ? 2
        : undefined,
    autoComplete: secret
      ? current
        ? "current-password"
        : "new-password"
      : name === "email"
        ? "email"
        : name === "phone"
          ? "tel"
          : "off",
  };
  if (checkbox)
    return (
      <label className="consent">
        <input name={name} type="checkbox" required />
        {labels[name]}{" "}
        <a
          className="textlink"
          href={"/" + name}
          target="_blank"
          rel="noreferrer"
        >
          Read {name}
        </a>
      </label>
    );
  return (
    <div>
      <label htmlFor={name}>{labels[name]}</label>
      <div className="credential">
        {name === "biography" ? (
          <textarea {...props} />
        ) : (
          <input
            {...props}
            type={type}
            min={type === "number" ? 0 : undefined}
            max={type === "number" ? 100 : undefined}
            pattern={name === "phone" ? "[+]?[0-9]{7,15}" : undefined}
          />
        )}
        {secret && (
          <button
            type="button"
            aria-label={(visible ? "Hide " : "Show ") + labels[name]}
            aria-pressed={visible}
            onClick={() => set(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {name === "phone" && (
        <small>7–15 digits with an optional leading +</small>
      )}
      {secret && !current && name !== "confirmPassword" && (
        <small>Use 15–128 characters.</small>
      )}
    </div>
  );
}
export function AccountForm({
  fields,
  submit,
  label,
  initial = {},
  login = false,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, show] = useState("");
  const { refresh } = useSession();
  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    show("");
    setError("");
    try {
      const values = Object.fromEntries(new FormData(form));
      for (const name of fields) {
        if (["terms", "privacy"].includes(name))
          values[name] = values[name] === "on";
        else if (name === "experience") values[name] = Number(values[name]);
        else if (!/password/i.test(name)) values[name] = values[name].trim();
      }
      if (
        values.confirmPassword !== undefined &&
        values.password !== values.confirmPassword
      )
        throw Error("The passwords must match.");
      const result = await submit(values);
      if (result) {
        show(result);
        if (!Object.keys(initial).length) form.reset();
      }
    } catch (e) {
      setError(e.message);
      if (e.status === 401 && !login) refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={send}>
      <fieldset className="stack" disabled={busy}>
        {fields.map((name) => (
          <Field key={name} name={name} login={login} initial={initial[name]} />
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <button disabled={busy} className="btn">
        {busy ? "Please wait…" : label}
      </button>
    </form>
  );
}
