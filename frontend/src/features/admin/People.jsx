import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Action,
  Badge,
  Fields,
  Form,
  Table,
  link,
  lookup,
  number,
  payload,
  useSave,
} from "./Controls";
import { Records } from "../profile/Account";
function Toggle({ person: r }) {
  const status = r.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  return r.status === "PENDING_VERIFICATION" ? (
    <small>Awaiting verification</small>
  ) : (
    <Action
      path={"users/" + r.id + "/status"}
      method="PATCH"
      body={{ status }}
      label={status === "ACTIVE" ? "Reactivate" : "Deactivate"}
      confirm={
        "Set " + r.fullName + " to " + status + " and revoke all sessions?"
      }
    />
  );
}
export function Directory({ kind }) {
  const faculty = kind === "faculty";
  return (
    <>
      <div className="row">
        <h1>{faculty ? "Faculty" : "Students"}</h1>
        {faculty && (
          <Link className="btn" to="/admin/faculty/create">
            Create faculty
          </Link>
        )}
      </div>
      <Records path={"/admin/" + kind}>
        {(rows) => (
          <Table
            rows={rows}
            placeholder="Search by name, email or ID"
            filters={{
              Status: (r) => r.status,
              ...(faculty ? { Specialization: (r) => r.specialization } : {}),
            }}
            columns={{
              Name: (r) => (
                <Link className="textlink" to={link(kind, r.id)}>
                  {r.fullName}
                </Link>
              ),
              Email: (r) => r.email,
              Status: (r) => <Badge value={r.status} />,
              Actions: (r) => <Toggle person={r} />,
            }}
          />
        )}
      </Records>
    </>
  );
}
export function Allocations({ db, person, courseId, batchId, locked }) {
  const initial = {
    faculty_id: person?.id || "",
    course_id: courseId || "",
    batch_id: batchId || "",
    subject_id: "",
    public_profile: false,
  };
  const [value, set] = useState(initial);
  const { save, busy, notice } = useSave();
  const items = db.allocations.filter(
    (a) =>
      (!person || a.faculty_id === person.id) &&
      (!courseId || a.course_id === courseId) &&
      (!batchId || a.batch_id === batchId),
  );
  const fields = [
    [
      "faculty_id",
      "Active faculty",
      db.teachers.filter((x) => x.status === "ACTIVE"),
      { disabled: !!person || !!value.id },
    ],
    [
      "course_id",
      "Course",
      db.courses.filter((c) => c.status !== "ARCHIVED"),
      { disabled: !!courseId },
    ],
    [
      "subject_id",
      "Subject (optional)",
      db.subjects.filter((s) => s.course_id === value.course_id && !s.archived),
      { required: false },
    ],
    [
      "batch_id",
      "Batch (optional)",
      db.batches.filter(
        (b) =>
          b.course_id === value.course_id &&
          ["UPCOMING", "ACTIVE"].includes(b.status),
      ),
      { required: !!batchId, disabled: !!batchId },
    ],
    [
      "public_profile",
      "I approve this faculty profile for public display on this course",
      "checkbox",
    ],
  ];
  async function submit() {
    const { faculty_id, ...data } = payload(fields, value);
    const result = await save(
      value.id
        ? "allocations/" + value.id
        : "faculty/" + faculty_id + "/assignments",
      {
        ...data,
        subject_id: data.subject_id || null,
        batch_id: data.batch_id || null,
      },
      value.id ? "PATCH" : "POST",
      "Save this faculty scope and publication permission?",
    );
    if (result) set(initial);
  }
  return (
    <>
      <h2>Faculty assignments</h2>
      {!locked && (
        <Form
          label={value.id ? "Replace assignment" : "Assign faculty"}
          notice={notice}
          busy={busy}
          onSubmit={submit}
        >
          <p>
            Leave subject empty for the full course syllabus. Only a selected
            batch is shared. Changing a scope retains the previous record.
          </p>
          <Fields
            fields={fields}
            value={value}
            set={(v) =>
              set(
                v.course_id !== value.course_id
                  ? {
                      ...v,
                      batch_id: "",
                      subject_id: "",
                      public_profile: false,
                    }
                  : v,
              )
            }
          />
          {value.id && (
            <button
              type="button"
              className="textlink"
              onClick={() => set(initial)}
            >
              Cancel edit
            </button>
          )}
        </Form>
      )}
      {items.length === 0 && <p>No current assignments.</p>}
      {items.map((a) => (
        <article className="card pad stack" key={a.id}>
          <h3>
            {lookup(db.teachers, a.faculty_id)?.name} ·{" "}
            {lookup(db.courses, a.course_id)?.title}
          </h3>
          <p>
            {lookup(db.subjects, a.subject_id)?.name || "Whole course"} ·{" "}
            {lookup(db.batches, a.batch_id)?.name || "No batch"} ·{" "}
            {a.public_profile ? "Public profile approved" : "Private profile"}
          </p>
          <div className="actions">
            {!locked && (
              <button className="textlink" onClick={() => set(a)}>
                Edit scope
              </button>
            )}
            <Action
              label="Remove assignment"
              path={"allocations/" + a.id + "/remove"}
              after={() => set(initial)}
            />
          </div>
        </article>
      ))}
    </>
  );
}
function Professional({ person }) {
  const [value, set] = useState(person);
  const navigate = useNavigate();
  const fields = [
    ["qualification", "Qualification"],
    number("experience", "Experience in years", 0, 100),
    ["specialization", "Specialization"],
    ["biography", "Biography", "area", { required: false, maxLength: 2000 }],
  ];
  const { save, busy, notice } = useSave();
  return (
    <Form
      label="Update professional profile"
      busy={busy}
      notice={notice}
      onSubmit={async () => {
        if (
          await save(
            "faculty/" + person.id,
            payload(fields, value),
            "PATCH",
            "Save changes to this professional profile?",
          )
        )
          navigate(link("faculty", person.id), {
            state: { message: "Professional profile updated." },
          });
      }}
    >
      <Fields value={value} set={set} fields={fields} />
    </Form>
  );
}
export function Person({ db, kind, id, edit }) {
  const faculty = kind === "faculty";
  return (
    <Records path={"/admin/" + kind + "/" + id}>
      {(r) => (
        <>
          <Link className="textlink" to={"/admin/" + kind}>
            ← Back to {kind}
          </Link>
          <h1>{r.fullName}</h1>
          {edit ? (
            <Professional person={r} />
          ) : (
            <>
              <section className="card pad stack">
                <Badge value={r.status} />
                <p>Account ID · {r.accountId}</p>
                <p>
                  {r.email} · {r.phone}
                </p>
                <p>
                  Registered {new Date(r.created_at).toLocaleString()} ·{" "}
                  {r.verified_at ? "Verified" : "Pending verification"}
                </p>
                {faculty && (
                  <>
                    <h3>{r.specialization}</h3>
                    <p>
                      {r.qualification} · {r.experience} years
                    </p>
                    <p>{r.biography}</p>
                    <Link className="textlink" to={link(kind, id) + "/edit"}>
                      Edit professional profile
                    </Link>
                  </>
                )}
                <div className="actions">
                  <Toggle person={r} />
                  {faculty && r.status === "ACTIVE" && (
                    <Action
                      path={"faculty/" + id + "/reset"}
                      label="Request password reset"
                    />
                  )}
                </div>
              </section>
              {faculty && (
                <Allocations
                  db={db}
                  person={r}
                  locked={r.status !== "ACTIVE"}
                />
              )}
              <h2>Recent activity</h2>
              {r.activity.length ? (
                r.activity.map((a, i) => (
                  <p key={i}>
                    {new Date(a.created_at).toLocaleString()} · {a.event}
                  </p>
                ))
              ) : (
                <p>No recorded activity.</p>
              )}
            </>
          )}
        </>
      )}
    </Records>
  );
}
