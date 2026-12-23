import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { useCatalogue } from "./catalogue";
import { faqs } from "./data";
import { Page, Accordion, SearchBar, Empty } from "../../components/ui";
export function FAQ() {
  const [query, set] = useState("");
  const items = faqs.filter((pair) =>
    pair.join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Page
      title="Frequently asked questions"
      intro="A guide to the planned learning experience. Account tools are available in development. Courses and lessons remain samples."
    >
      <SearchBar
        label="Search questions and answers"
        value={query}
        onChange={set}
      />
      {items.length ? <Accordion items={items} /> : <Empty />}
      <Link className="textlink" to="/contact">
        Contact Us →
      </Link>
    </Page>
  );
}
export function Contact({ enquiry = false }) {
  const [params] = useSearchParams();
  const { courses } = useCatalogue();
  const [errors, set] = useState({});
  const [checked, confirm] = useState(false);
  const fields = [
    ["name", "Full name", "text"],
    ["email", "Email address", "email"],
    ...(enquiry
      ? [
          ["phone", "Phone number", "tel"],
          ["course", "Interested course", "select"],
        ]
      : [["subject", "Subject", "text"]]),
    ["message", "Message", "textarea"],
  ];
  function reset() {
    set({});
    confirm(false);
  }
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const invalid = {};
    for (const [id, label, type] of fields) {
      const control = form.elements.namedItem(id);
      const value = control.value.trim();
      if (!value) invalid[id] = label + " is required.";
      else if (
        type === "email" &&
        (!control.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))
      )
        invalid[id] = "Enter an email like name@example.com.";
      else if (
        type === "tel" &&
        (!/^\+?[\d ()-]+$/.test(value) ||
          !/^\d{7,15}$/.test(value.replace(/\D/g, "")))
      )
        invalid[id] = "Enter a phone number with 7 to 15 digits.";
    }
    const first = Object.keys(invalid)[0];
    set(invalid);
    confirm(!first);
    if (first) form.elements.namedItem(first).focus();
  }
  return (
    <Page
      title={enquiry ? "Course enquiry" : "Contact Us"}
      intro="Prototype only. Use sample details. Nothing is sent to a server, saved in a database or delivered to support."
    >
      <div className="split support">
        <form
          className="stack card pad"
          noValidate
          onSubmit={submit}
          onReset={reset}
          onChange={(e) => {
            confirm(false);
            set({ ...errors, [e.target.name]: undefined });
          }}
        >
          <b>All fields are required</b>
          {fields.map(([id, label, type]) => {
            const props = {
              id,
              name: id,
              required: true,
              "aria-invalid": !!errors[id],
              "aria-describedby": errors[id] ? id + "-error" : undefined,
            };
            return (
              <div key={id}>
                <label htmlFor={id}>{label}</label>
                {type === "textarea" ? (
                  <textarea {...props} rows={5} />
                ) : type === "select" ? (
                  <select
                    key={courses.length}
                    {...props}
                    defaultValue={params.get("course") || ""}
                  >
                    <option value="">Choose a course</option>
                    {courses.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input {...props} type={type} />
                )}
                {errors[id] && (
                  <p className="error" role="alert" id={id + "-error"}>
                    {errors[id]}
                  </p>
                )}
              </div>
            );
          })}
          <div className="actions">
            <button className="btn">
              Check {enquiry ? "enquiry" : "message"}
            </button>
            <button
              type="reset"
              className="textlink"
              onClick={(e) => {
                if (enquiry) {
                  e.preventDefault();
                  const form = e.currentTarget.form;
                  form.reset();
                  form.elements.namedItem("course").value = "";
                }
              }}
            >
              Clear form
            </button>
          </div>
          {checked && (
            <p role="status">
              Your details passed local validation. Nothing was sent.
            </p>
          )}
        </form>
        <aside className="stack panel">
          <h2>Support</h2>
          <p>
            For questions about fees, access or technical issues, start with our
            FAQ. Support contact details are awaiting confirmation.
          </p>
          <p>
            Email · Not configured
            <br />
            Phone · Not configured
            <br />
            Address · Not configured
          </p>
          <Link className="textlink" to="/faq">
            Read the FAQ →
          </Link>
          <Link className="textlink" to={enquiry ? "/contact" : "/enquiry"}>
            {enquiry ? "Contact Us" : "Course enquiry"} →
          </Link>
        </aside>
      </div>
    </Page>
  );
}
const drafts = {
  privacy: [
    "Privacy Policy",
    "Contact and enquiry forms check sample entries locally. Account forms use the development server and database. Use development information only. Before publication, the policy needs to describe which records the platform collects, the purpose of each record, retention periods and how to request changes.",
  ],
  terms: [
    "Terms and Conditions",
    "The catalogue lists published courses. The proposed learning model limits course materials to authorized students. Account responsibilities, content permissions and access conditions still require review.",
  ],
  "refund-policy": [
    "Refund Policy",
    "Checkout uses Razorpay Test Mode for INR courses. No real funds are transferred. Refund eligibility, request channels, processing times and the effect on course access remain undecided. Review the approved policy before making a future purchase.",
  ],
};
export function Notice({ page }) {
  const draft = drafts[page];
  return (
    <Page title={draft[0]} intro="Draft · Awaiting review before publication">
      <p className="panel">{draft[1]}</p>
    </Page>
  );
}
