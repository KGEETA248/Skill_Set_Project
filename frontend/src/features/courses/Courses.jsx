import { Link, useParams, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Page,
  CourseGrid,
  Missing,
  Select,
  SearchBar,
  CatalogueState,
  Syllabus,
} from "../../components/ui";
import { useCatalogue, money, amount } from "../public/catalogue";
import { samples } from "../public/data";
export function Catalogue() {
  const state = useCatalogue();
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
    currency = field("currency"),
    fee = field("fee"),
    sort = field("sort");
  const focus = params.has("search");
  useEffect(() => {
    if (focus) document.querySelector("input[type=search]")?.focus();
  }, [focus]);
  const currencies = [...new Set(state.courses.map((c) => c.currency))];
  const price = (c) => Number(amount(c.fee - c.discount, c.currency));
  const items = state.courses.filter(
    (c) =>
      [c.title, c.summary, c.category, ...c.teachers.map((p) => p.name)]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()) &&
      (!category.value || category.value === c.category) &&
      (!duration.value ||
        (duration.value === "Up to 12 weeks" ? c.weeks <= 12 : c.weeks > 12)) &&
      (!currency.value || c.currency === currency.value) &&
      (!fee.value || price(c) <= Number(fee.value)),
  );
  const sorts = new Map([
    [
      "Lowest fee",
      (a, b) => a.currency.localeCompare(b.currency) || price(a) - price(b),
    ],
    [
      "Highest fee",
      (a, b) => a.currency.localeCompare(b.currency) || price(b) - price(a),
    ],
    ["Shortest first", (a, b) => a.weeks - b.weeks],
    ["Title A–Z", (a, b) => a.title.localeCompare(b.title)],
  ]);
  if (sorts.has(sort.value)) items.sort(sorts.get(sort.value));
  return (
    <Page
      title="Explore courses"
      intro="Browse published courses. Fee sorting groups prices by currency without exchange-rate conversions."
    >
      <SearchBar label="Search courses or faculty" {...query} />
      <div className="filters">
        <Select label="Category" options={state.categories} {...category} />
        <Select
          label="Duration"
          options={["Up to 12 weeks", "Over 12 weeks"]}
          {...duration}
        />
        <Select label="Currency" options={currencies} {...currency} />
        <label>
          Maximum final fee
          <input
            type="number"
            min="0"
            step="any"
            value={fee.value}
            onChange={(e) => fee.onChange(e.target.value)}
          />
        </label>
        <Select label="Sort by" options={[...sorts.keys()]} {...sort} />
      </div>
      <div className="row">
        <b role="status">{items.length} courses</b>
        <button className="textlink" onClick={() => set({})}>
          Clear filters
        </button>
      </div>
      {state.error || state.loading ? (
        <CatalogueState state={state} />
      ) : (
        <CourseGrid items={items} />
      )}
      <Link to="/samples/python" className="textlink">
        Watch standalone sample lessons →
      </Link>
    </Page>
  );
}
export function Sample() {
  const { slug } = useParams();
  if (!Object.hasOwn(samples, slug)) return <Missing />;
  const [title, ...lines] = samples[slug];
  return (
    <Page
      title={title}
      intro="Standalone demonstration · Silent sample only. This clip is independent of the published catalogue."
    >
      <video
        className="video"
        key={slug}
        controls
        playsInline
        preload="metadata"
        poster={"/media/" + slug + ".svg"}
        aria-label={title}
        src={"/media/" + slug + ".mp4"}
      />
      <ol className="stack panel">
        {lines.map((line, i) => (
          <li key={line}>
            <b>{["Start", "Step", "Result"][i]}</b> <code>{line}</code>
          </li>
        ))}
      </ol>
      <div className="actions">
        {Object.entries(samples).map(([key, [name]]) => (
          <Link className="textlink" key={key} to={"/samples/" + key}>
            {name}
          </Link>
        ))}
      </div>
      <Link className="btn" to="/courses">
        Explore courses
      </Link>
    </Page>
  );
}
export function Course() {
  const { slug } = useParams();
  const state = useCatalogue();
  const [notice, set] = useState("");
  if (state.error || state.loading)
    return (
      <Page title="Course">
        <CatalogueState state={state} />
      </Page>
    );
  const c = state.courses.find((item) => item.slug === slug);
  if (!c) return <Missing />;
  return (
    <Page
      title={c.title}
      intro={
        c.category +
        " · " +
        c.weeks +
        " weeks · " +
        c.access_days +
        " days of access"
      }
    >
      <div className="split">
        <img className="cover" src={"/media/" + c.thumbnail + ".svg"} alt="" />
        <section className="stack">
          <p>{c.description}</p>
          {c.teachers.map((p) => (
            <Link className="textlink" key={p.id} to={"/faculty/" + p.id}>
              {p.name} · {p.area}
            </Link>
          ))}
          <h3>{money(c)} · Full payment</h3>
          {c.discount > 0 && (
            <p>
              Original {c.currency} {amount(c.fee, c.currency)} · Discount{" "}
              {amount(c.discount, c.currency)}
            </p>
          )}
          <button className="btn" onClick={() => set(slug)}>
            Enroll Now · Phase 04
          </button>
          {notice === slug && (
            <p role="status">
              Checkout and enrollment are unavailable until Phase 04.
            </p>
          )}
          <Link className="textlink" to={"/enquiry?course=" + slug}>
            Ask about this course →
          </Link>
        </section>
      </div>
      <h2>Learning objectives</h2>
      <p className="whitespace-pre-line">{c.objectives}</p>
      <p>
        <b>Eligibility</b> · {c.eligibility}
      </p>
      <p>
        <b>Prerequisites</b> · {c.prerequisites}
      </p>
      <h2>Subjects and syllabus</h2>
      <Syllabus subjects={c.subjects} />
      <h2>Completion criteria</h2>
      <p>
        {c.lessons} lessons · {c.assignments} assignments · {c.exams}{" "}
        examinations · Minimum {c.passing}%. Certificates also require faculty
        recommendation and admin approval.
      </p>
      {state.courses.length > 1 && (
        <>
          <h2>More courses</h2>
          <CourseGrid
            items={state.courses.filter((x) => x !== c).slice(0, 3)}
          />
        </>
      )}
    </Page>
  );
}
