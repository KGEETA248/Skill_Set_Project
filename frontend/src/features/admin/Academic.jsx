import { lazy, Suspense } from "react";
const Criteria = lazy(() =>
  import("../completion/Awards").then((m) => ({ default: m.Criteria })),
);
import { StudentSeats } from "./StudentSeats";
import Publication from "./Publication";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
function hasPrice(r) {
  return (
    r.fee != null && Intl.supportedValuesOf("currency").includes(r.currency)
  );
}
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Records } from "../profile/Account";
import {
  Action,
  Badge,
  Fields,
  Form,
  Table,
  description,
  link,
  lookup,
  number,
  payload,
  slugField,
  titleField,
  useSave,
} from "./Controls";
import { money, minor, amount } from "../public/catalogue";
import { Curriculum, SyllabusPreview } from "./Curriculum";
import { Allocations, Person } from "./People";
import { Missing } from "../../components/ui";
const active = (row) => row.status === "ACTIVE";
const live = (row) => row.status !== "ARCHIVED";
function Categories({ db }) {
  const [record, set] = useState({ status: "ACTIVE" });
  const fields = [
    titleField,
    slugField,
    description,
    [
      "status",
      "Status",
      record.id ? ["ACTIVE", "INACTIVE", "ARCHIVED"] : ["ACTIVE", "INACTIVE"],
    ],
  ];
  const { save, notice, busy } = useSave();
  function clear() {
    set({ status: "ACTIVE" });
  }
  return (
    <>
      <h1>Course categories</h1>
      <Form
        label={record.id ? "Save changes" : "Add category"}
        busy={busy}
        notice={notice}
        onSubmit={async () => {
          if (
            await save(
              "categories" + (record.id ? "/" + record.id : ""),
              payload(fields, record),
              record.id ? "PATCH" : "POST",
              record.id ? "Save category and status changes?" : null,
            )
          )
            clear();
        }}
      >
        <Fields value={record} set={set} fields={fields} />
        {record.id && (
          <button className="textlink" type="button" onClick={clear}>
            Cancel edit
          </button>
        )}
      </Form>
      <Table
        rows={db.categories}
        placeholder="Search categories"
        filters={{ Status: (r) => r.status }}
        columns={{
          Category: (r) => r.name,
          Slug: (r) => r.slug,
          Status: (r) => <Badge value={r.status} />,
          Actions: (r) =>
            live(r) && (
              <button
                className="textlink"
                onClick={() => {
                  set(r);
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
            ),
        }}
      />
    </>
  );
}
const openBatches = ["ACTIVE", "UPCOMING"];
function Editor({ db, kind, record }) {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#pricing" || hash === "#criteria")
      document.getElementById(hash.slice(1))?.focus();
  }, [hash]);
  const course = kind === "courses";
  const navigate = useNavigate();
  const { save, busy, notice } = useSave();
  const [value, set] = useState(() =>
    record
      ? course
        ? {
            ...record,
            currency: hasPrice(record) ? record.currency : "",
            fee: hasPrice(record) ? amount(record.fee, record.currency) : "",
            discount: hasPrice(record)
              ? amount(record.discount, record.currency)
              : "0",
          }
        : record
      : course
        ? { lessons: 0, assignments: 0, exams: 0, passing: 0, discount: "0" }
        : { status: "UPCOMING" },
  );
  const main = course
    ? [
        ["title", "Course title"],
        slugField,
        ["category_id", "Category", db.categories.filter(active)],
        [
          "thumbnail",
          "Local cover",
          ["frontend", "java", "mern", "python", "sql", "testing"],
        ],
        ["summary", "Short description", "area", { maxLength: 500 }],
        description,
        ["objectives", "Learning objectives", "area"],
        ["eligibility", "Eligibility criteria", "area"],
        ["prerequisites", "Prerequisites", "area"],
        number("weeks", "Duration in weeks", 1),
        number("access_days", "Access in days", 1),
        ["featured", "Feature on homepage", "checkbox"],
      ]
    : [
        titleField,
        [
          "course_id",
          "Course",
          db.courses.filter(live),
          { disabled: !!record },
        ],
        ["starts", "Start date", "date"],
        ["ends", "End date", "date", { min: value.starts }],
        number("capacity", "Maximum students", 1),
        [
          "status",
          "Batch status",
          !record
            ? ["UPCOMING"]
            : record.status === "UPCOMING"
              ? ["UPCOMING", "ACTIVE", "CANCELLED"]
              : ["ACTIVE", "COMPLETED", "CANCELLED"],
        ],
        description,
      ];
  const fees = [
    ["currency", "Currency", Intl.supportedValuesOf("currency")],
    ["fee", "Full fee", "text", { inputMode: "decimal" }],
    [
      "discount",
      "Fixed discount (optional)",
      "text",
      { inputMode: "decimal", required: false },
    ],
  ];
  const criteria = [
    number("lessons", "Required lessons"),
    number("assignments", "Required assignments"),
    number("exams", "Required exams"),
    number("passing", "Minimum pass %", 0, 100),
  ];
  function price() {
    const fee = minor(value.fee, value.currency),
      discount = minor(value.discount, value.currency);
    if (fee <= discount)
      throw Error("Enter a positive fee and a smaller discount.");
    return { fee, discount, currency: value.currency };
  }
  function preview() {
    if (!value.currency || !value.fee)
      return "Choose currency and enter a fee.";
    try {
      return money(price());
    } catch (e) {
      return e.message;
    }
  }
  const fields = (list) => <Fields fields={list} value={value} set={set} />;
  async function submit() {
    const data = payload(main, value);
    if (course) Object.assign(data, price(), payload(criteria, value));
    const result = await save(
      kind + (record ? "/" + record.id : ""),
      data,
      record ? "PATCH" : "POST",
      record
        ? "Save these changes? Published changes are visible immediately."
        : null,
    );
    if (result)
      navigate(link(kind, result.id), {
        state: { message: "Saved successfully." },
      });
  }
  return (
    <>
      <Link className="textlink" to={"/admin/" + kind}>
        ← Back to list
      </Link>
      <h1>
        {record ? "Edit" : "Create"} {course ? "course" : "batch"}
      </h1>
      <Form
        label={record ? "Save changes" : course ? "Save draft" : "Create batch"}
        onSubmit={submit}
        busy={busy}
        notice={notice}
      >
        {fields(main)}
        {course ? (
          <>
            {value.thumbnail && (
              <img
                className="max-w-52 rounded-xl"
                src={"/media/" + value.thumbnail + ".svg"}
                alt="Selected course cover"
              />
            )}
            <h2 id="pricing" tabIndex={-1}>
              Full course fee
            </h2>
            {fields(fees)}
            <p className="panel">Final payable amount · {preview()}</p>
            <h2 id="criteria" tabIndex={-1}>
              Completion criteria
            </h2>
            {fields(criteria)}
          </>
        ) : (
          <p>
            Assign students and faculty from the batch details after saving.
          </p>
        )}
      </Form>
    </>
  );
}
function List({ db, kind }) {
  const course = kind === "courses";
  const label = course ? "Courses" : "Batches";
  const parent = (r) => lookup(db.courses, r.course_id)?.title;
  return (
    <>
      <div className="row">
        <h1>{label}</h1>
        <Link className="btn" to={"/admin/" + kind + "/create"}>
          Create {course ? "course" : "batch"}
        </Link>
      </div>
      {!course && <StudentSeats db={db} />}
      <Table
        rows={db[kind]}
        placeholder={"Search " + kind}
        search={(r) =>
          [
            r.title,
            r.name,
            r.slug,
            r.id,
            r.category,
            r.description,
            parent(r),
          ].join(" ")
        }
        filters={{
          Status: (r) => r.status,
          ...(course ? { Category: (r) => r.category } : { Course: parent }),
        }}
        sorts={
          course
            ? {
                "Title A–Z": (a, b) => a.title.localeCompare(b.title),
                "Shortest first": (a, b) => a.weeks - b.weeks,
                "Fee by currency": (a, b) =>
                  a.currency.localeCompare(b.currency) ||
                  a.fee - a.discount - (b.fee - b.discount),
              }
            : { "Start date": (a, b) => a.starts.localeCompare(b.starts) }
        }
        columns={{
          [course ? "Course" : "Batch"]: (r) => (
            <Link className="textlink" to={link(kind, r.id)}>
              {r.title || r.name}
            </Link>
          ),
          ...(course
            ? {
                Category: (r) => r.category,
                Fee: (r) => (hasPrice(r) ? money(r) : "Not configured"),
              }
            : {
                Course: parent,
                Starts: (r) => r.starts,
                Capacity: (r) => r.capacity,
                Allocated: (r) => r.allocated,
                Reserved: (r) => r.reserved,
                Available: (r) => r.available,
              }),
          Status: (r) => <Badge value={r.status} />,
        }}
      />
    </>
  );
}
function Detail({ db, kind, record: r }) {
  const path = kind + "/" + r.id;
  const course = kind === "courses";
  const editable = course ? live(r) : openBatches.includes(r.status);
  return (
    <>
      <Link className="textlink" to={"/admin/" + kind}>
        ← Back to list
      </Link>
      <div className="row">
        <h1>{r.title || r.name}</h1>
        <Badge value={r.status} />
      </div>
      <div className="actions">
        {editable && (
          <Link className="btn" to={"/admin/" + path + "/edit"}>
            Edit {course ? "course" : "batch"}
          </Link>
        )}
        {course && editable && (
          <>
            {(r.status === "PUBLISHED" ? ["unpublish"] : ["archive"]).map(
              (verb) => (
                <Action
                  key={verb}
                  path={path + "/" + verb}
                  label={verb[0].toUpperCase() + verb.slice(1)}
                  confirm={verb + " this course?"}
                />
              ),
            )}
          </>
        )}
      </div>
      {course && (
        <Suspense fallback="Loading…">
          <Criteria id={r.id} />
        </Suspense>
      )}
      {course && <Publication course={r} db={db} />}
      <section className="card pad stack">
        <p>{r.description}</p>
        {course ? (
          <>
            <p>
              {r.category} · {r.slug} · {r.weeks} weeks · {r.access_days} days
              of access
            </p>
            <p>{r.summary}</p>
            <p>Objectives · {r.objectives}</p>
            <p>Eligibility · {r.eligibility}</p>
            <p>Prerequisites · {r.prerequisites}</p>
            {hasPrice(r) ? (
              <>
                <h3>Full payment · {money(r)}</h3>
                <p>
                  List fee {amount(r.fee, r.currency)} less{" "}
                  {amount(r.discount, r.currency)} {r.currency}
                </p>
              </>
            ) : (
              <p>Price not configured</p>
            )}
            {r.lessons == null ? (
              <p>Completion criteria not configured</p>
            ) : (
              <p>
                {r.lessons} lessons · {r.assignments} assignments · {r.exams}{" "}
                examinations · {r.passing}% minimum
              </p>
            )}
          </>
        ) : (
          <>
            <p>Batch ID · {r.id}</p>
            <p>
              {lookup(db.courses, r.course_id)?.title} · {r.starts} to {r.ends}
            </p>
            <p>
              Capacity · {r.capacity} | Allocated · {r.allocated} | Reserved ·{" "}
              {r.reserved} | Available · {r.available}
            </p>
          </>
        )}
      </section>
      {course && (
        <>
          <div className="row">
            <h2>Syllabus</h2>
            {editable && (
              <Link className="textlink" to={"/admin/subjects?course=" + r.id}>
                Manage curriculum →
              </Link>
            )}
          </div>
          <SyllabusPreview db={db} id={r.id} />
        </>
      )}
      {!course && <StudentSeats db={db} batch={r} />}
      <Allocations
        db={db}
        courseId={course ? r.id : r.course_id}
        batchId={course ? null : r.id}
        locked={!editable}
      />
    </>
  );
}
export function Academic({ kind, mode }) {
  const { id } = useParams();
  return (
    <Records path="/admin/academics">
      {(db) => {
        if (kind === "categories") return <Categories db={db} />;
        if (kind === "subjects") return <Curriculum db={db} />;
        if (kind === "faculty" || kind === "students")
          return (
            <Person
              key={id + mode}
              db={db}
              kind={kind}
              id={id}
              edit={mode === "edit"}
            />
          );
        if (mode === "list") return <List key={kind} kind={kind} db={db} />;
        const record = lookup(db[kind], id);
        if (id && !record) return <Missing />;
        if (mode === "detail")
          return <Detail key={id} db={db} kind={kind} record={record} />;
        if (
          record &&
          (kind === "courses"
            ? !live(record)
            : !openBatches.includes(record.status))
        )
          return <p>This historical record is read-only.</p>;
        return (
          <Editor
            key={kind + (id || "new")}
            kind={kind}
            db={db}
            record={record}
          />
        );
      }}
    </Records>
  );
}
