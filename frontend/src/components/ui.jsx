import { Link } from "react-router-dom";
import { Clock, ArrowRight, Search } from "lucide-react";
import { money } from "../features/public/catalogue";
export function Heading({ title, to, label = "View all", children }) {
  return (
    <div className="heading">
      <div>
        <h2>{title}</h2>
        {children}
      </div>
      {to && (
        <Link className="textlink" to={to}>
          {label}
          <ArrowRight />
        </Link>
      )}
    </div>
  );
}
export function SearchBar({ label, value, onChange }) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Select({ label, value, options, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
export function Accordion({ items }) {
  return (
    <div className="accordion">
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}
export function CourseGrid({ items }) {
  return items.length ? (
    <div className="grid3">
      {items.map((course) => (
        <CourseCard key={course.slug} course={course} />
      ))}
    </div>
  ) : (
    <Empty />
  );
}
export function CourseCard({ course: c }) {
  return (
    <article className="card course">
      <img src={"/media/" + c.thumbnail + ".svg"} alt="" loading="lazy" />
      <div className="pad stack">
        <div className="row">
          <small>{c.category}</small>
          <span className="icon-label">
            <Clock />
            {c.weeks} weeks
          </span>
        </div>
        <h3>{c.title}</h3>
        <p>{c.summary}</p>
        {c.teachers.map((p) => (
          <Link className="textlink" key={p.id} to={"/faculty/" + p.id}>
            {p.name}
          </Link>
        ))}
        <div className="row price">
          <strong>{money(c)}</strong>
          <Link
            className="textlink"
            to={"/courses/" + c.slug}
            aria-label={"View details for " + c.title}
          >
            View Details <ArrowRight />
          </Link>
        </div>
      </div>
    </article>
  );
}
export function FacultyGrid({ items }) {
  return items.length ? (
    <div className="grid3">
      {items.map((person) => (
        <FacultyCard key={person.id} person={person} />
      ))}
    </div>
  ) : (
    <Empty />
  );
}
export function FacultyCard({ person: p }) {
  return (
    <article className="card pad stack">
      <span className="avatar">{p.name[0]}</span>
      <h3>{p.name}</h3>
      <b>
        {p.area} · {p.years} years
      </b>
      <p>{p.degree}</p>
      <div>
        {p.courses.map((c) => (
          <Link
            className="block underline"
            key={c.slug}
            to={"/courses/" + c.slug}
          >
            {c.title}
          </Link>
        ))}
      </div>
      <Link className="textlink" to={"/faculty/" + p.id}>
        View Faculty <ArrowRight />
      </Link>
    </article>
  );
}
export function Empty() {
  return (
    <p role="status" className="panel">
      Nothing to show yet. Check your filters or return later.
    </p>
  );
}
export function Page({ title, intro, children }) {
  return (
    <div className="wrap section stack page">
      <Link className="textlink" to="/">
        ← Home
      </Link>
      <h1>{title}</h1>
      {intro && <p className="lead">{intro}</p>}
      {children}
    </div>
  );
}
export function Missing() {
  return (
    <Page
      title="404 · Page not found"
      intro="This address doesn’t match a page in Skill Set."
    >
      <Link className="btn" to="/courses">
        Explore Courses
      </Link>
    </Page>
  );
}
export function Syllabus({ subjects }) {
  return subjects.length ? (
    subjects.map((s) => (
      <details key={s.code}>
        <summary>
          {s.code} · {s.name}
        </summary>
        <p>{s.description}</p>
        {s.modules.map((m) => (
          <section key={m.name} className="pad">
            <h3>{m.name}</h3>
            <p>{m.description}</p>
            <ol className="list-decimal pl-6">
              {m.topics.map((t) => (
                <li key={t.name}>
                  <b>{t.name}</b> · {t.description}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </details>
    ))
  ) : (
    <p>No syllabus available yet.</p>
  );
}
export function CatalogueState({ state }) {
  return state.loading ? (
    <p role="status">Loading catalogue…</p>
  ) : state.error ? (
    <p role="alert">
      Catalogue unavailable.{" "}
      <button className="textlink" onClick={() => state.refresh()}>
        Retry
      </button>
    </p>
  ) : null;
}
