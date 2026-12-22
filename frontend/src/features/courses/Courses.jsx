import { Link, useParams, useSearchParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { courses, categories } from "../public/data";
import {
  Page,
  Accordion,
  CourseGrid,
  Missing,
  Select,
  SearchBar,
  money,
} from "../../components/ui";
export function Catalogue() {
  const [params, set] = useSearchParams();
  const field = (key) => ({
    value: params.get(key) || "",
    onChange: (value) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      set(next, { replace: true, preventScrollReset: true });
    },
  });
  const query = field("q"),
    category = field("category"),
    duration = field("duration"),
    fee = field("fee"),
    sort = field("sort");
  useEffect(() => {
    if (params.get("search"))
      document.querySelector("input[type=search]")?.focus();
  }, [params.get("search")]);
  const items = courses.filter(
    (c) =>
      [c.title, c.summary, c.category, c.teacher.name]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()) &&
      (!category.value || category.value === c.category) &&
      (!duration.value ||
        (duration.value === "Up to 12 weeks" ? c.weeks <= 12 : c.weeks > 12)) &&
      (!fee.value ||
        (fee.value === "Under ₹8,000" ? c.fee < 8000 : c.fee >= 8000)),
  );
  const sorts = new Map([
    ["Lowest fee", (a, b) => a.fee - b.fee],
    ["Highest fee", (a, b) => b.fee - a.fee],
    ["Shortest first", (a, b) => a.weeks - b.weeks],
    ["Title A–Z", (a, b) => a.title.localeCompare(b.title)],
  ]);
  if (sorts.has(sort.value)) items.sort(sorts.get(sort.value));
  return (
    <Page
      title="Explore courses"
      intro="Sample catalogue · All course details, prices and instructors are illustrative."
    >
      <SearchBar label="Search courses or faculty" {...query} />
      <div className="filters">
        <Select label="Category" options={categories} {...category} />
        <Select
          label="Duration"
          options={["Up to 12 weeks", "Over 12 weeks"]}
          {...duration}
        />
        <Select
          label="Fee"
          options={["Under ₹8,000", "₹8,000 and above"]}
          {...fee}
        />
        <Select label="Sort by" options={[...sorts.keys()]} {...sort} />
      </div>
      <div className="row">
        <b role="status">
          {items.length} {items.length === 1 ? "course" : "courses"}
        </b>
        <button className="textlink" onClick={() => set({})}>
          Clear filters
        </button>
      </div>
      <CourseGrid items={items} />
    </Page>
  );
}
export function Course({ preview = false }) {
  const { slug } = useParams();
  const [notice, set] = useState("");
  const c = courses.find((item) => item.slug === slug);
  if (!c) return <Missing />;
  const path = "/courses/" + slug;
  const teacher = (
    <Link className="textlink" to={"/faculty/" + c.teacher.id}>
      Demo faculty · {c.teacher.name} · {c.teacher.area}
    </Link>
  );
  if (preview)
    return (
      <Page
        title={c.demo.lesson}
        intro={
          "Sample lesson from " +
          c.title +
          " · Silent 15-second example. No paid recording is included."
        }
      >
        <video
          className="video"
          key={slug}
          controls
          playsInline
          preload="metadata"
          poster={c.thumbnail}
          aria-label={c.demo.lesson}
          src={c.demo.url}
        >
          Video playback unavailable.
        </video>
        <h2>Lesson overview</h2>
        <p>
          Read the starting example, predict what the next step does, then
          compare your answer with the result.
        </p>
        <ol className="stack panel">
          {c.demo.slides.map((line, i) => (
            <li key={line}>
              <b>{["Start", "Step", "Result"][i]}</b> <code>{line}</code>
            </li>
          ))}
        </ol>
        {teacher}
        <p>
          {c.summary} {c.weeks} weeks · {money(c.fee)}
        </p>
        <Link className="btn" to={path}>
          View {c.title}
        </Link>
      </Page>
    );
  return (
    <Page
      title={c.title}
      intro={"Sample course · " + c.category + " · Recorded lessons"}
    >
      <div className="split">
        <img className="cover" src={c.thumbnail} alt="" />
        <section className="stack">
          <p>{c.description}</p>
          {teacher}
          <h3>
            {money(c.fee)} · {c.weeks} weeks
          </h3>
          <div className="actions">
            <Link className="btn" to={path + "/demo"}>
              Demo lesson
            </Link>
            <button className="btn secondary-action" onClick={() => set(slug)}>
              Enroll Now
            </button>
          </div>
          {notice === slug && (
            <p role="status">
              Checkout and enrollment open in Phase 04. No enrollment has been
              made.
            </p>
          )}
          <Link className="textlink" to={"/enquiry?course=" + slug}>
            Ask about this course →
          </Link>
        </section>
      </div>
      <h2>Learning objectives</h2>
      <ul className="list-disc pl-6">
        {c.objectives.map((goal) => (
          <li key={goal}>{goal}</li>
        ))}
      </ul>
      <p>
        <b>Prerequisites</b> · {c.needs}
      </p>
      <h2>Subjects and syllabus</h2>
      <Accordion
        items={c.subjects.map(([name, goal]) => [
          name,
          goal +
            ". Practice this step in the course project and review your work.",
        ])}
      />
      <h2>Assessment and completion</h2>
      <p>
        Practice with assignments reviewed by faculty. Scheduled examinations
        follow course-specific rules. A certificate requires meeting the
        completion criteria, faculty recommendation and admin approval.
      </p>
      <HeadingRelated course={c} />
    </Page>
  );
}
function HeadingRelated({ course }) {
  const others = courses
    .filter((c) => c !== course)
    .sort(
      (a, b) =>
        Number(b.teacher === course.teacher) -
        Number(a.teacher === course.teacher),
    );
  return (
    <>
      <h2>Related courses</h2>
      <CourseGrid items={others.slice(0, 3)} />
    </>
  );
}
