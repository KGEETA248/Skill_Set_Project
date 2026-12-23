import { useCatalogue } from "./catalogue";
import { CatalogueState } from "../../components/ui";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Layers,
  CodeXml,
  Database,
  PanelsTopLeft,
  Bug,
  PlayCircle,
  BookOpen,
  Users,
  ClipboardCheck,
  Award,
} from "lucide-react";
import {
  Heading,
  CourseGrid,
  FacultyGrid,
  Accordion,
  Page,
} from "../../components/ui";
import { reviews, faqs } from "./data";
import hero from "../../assets/learner.svg";
const icons = [Layers, CodeXml, Database, PanelsTopLeft, Bug];
function Benefits() {
  return (
    <section className="wash">
      <div className="wrap section">
        <Heading title="How learning works" />
        <div className="five">
          {[
            [PlayCircle, "Recorded lessons", "Pause and revisit examples."],
            [BookOpen, "Digital library", "Read course materials."],
            [Users, "Experienced faculty", "Ask your instructor questions."],
            [
              ClipboardCheck,
              "Practice",
              "Apply ideas in assignments and assessments.",
            ],
            [Award, "Certificates", "Qualify through approved completion."],
          ].map(([Icon, title, text]) => (
            <div key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <ol className="steps">
          {[
            "Explore courses",
            "Register and verify",
            "Enroll after verified full payment",
            "Learn and complete assessments",
            "Receive a certificate after approval",
          ].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
function Testimonials() {
  return (
    <section className="wrap section">
      <Heading title="Student perspectives">
        <p>Sample testimonials · Fictional reviews and ratings</p>
      </Heading>
      <div className="grid3">
        {reviews.map(([name, id, quote, stars]) => (
          <figure key={name} className="card pad stack">
            <strong className="rating" aria-label={stars + " out of 5"}>
              {"★".repeat(stars)}
              {"☆".repeat(5 - stars)}
            </strong>
            <blockquote>“{quote}”</blockquote>
            <figcaption className="icon-label">
              <b className="avatar">{name[0]}</b>
              {name} ·{" "}
              {
                { 1: "Python sample", 3: "SQL sample", 4: "Frontend sample" }[
                  id
                ]
              }
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
export function Home() {
  const state = useCatalogue();
  const { courses, categories, faculty } = state;
  const featured = courses.filter((c) => c.featured);
  return (
    <>
      <section className="hero">
        <div className="wrap split">
          <div>
            <small>Learn at your own pace</small>
            <h1>
              Build skills.
              <br />
              Write <em>real code.</em>
            </h1>
            <p className="lead">
              Go from watching a tutorial to building your own projects with
              recorded lessons and guided practice.
            </p>
            <div className="actions">
              <Link className="btn" to="/courses">
                Explore Courses <ArrowRight />
              </Link>
              <Link className="icon-label" to="/samples/python">
                <PlayCircle />
                Watch sample lesson
              </Link>
            </div>
          </div>
          <img src={hero} alt="Learner following a coding lesson on a laptop" />
        </div>
      </section>
      <section className="wrap section">
        <Heading
          title="Explore by category"
          to="/courses"
          label="All courses"
        />
        <CatalogueState state={state} />
        {!categories.length && !state.loading && !state.error && (
          <p>No published courses yet.</p>
        )}
        <div className="five">
          {categories.map((name, i) => {
            const Icon = icons[i % icons.length];
            return (
              <Link
                key={name}
                className="category"
                to={"/courses?category=" + encodeURIComponent(name)}
              >
                <Icon />
                {name}
              </Link>
            );
          })}
        </div>
      </section>
      <section className="wrap section">
        <Heading
          title={featured.length ? "Featured courses" : "Latest courses"}
          to="/courses"
        />
        <CourseGrid
          items={(featured.length ? featured : courses).slice(0, 3)}
        />
      </section>
      <Benefits />
      {courses.length > 3 && (
        <section className="wrap section">
          <Heading title="More courses" to="/courses" />
          <CourseGrid
            items={courses
              .filter(
                (c) =>
                  !(featured.length ? featured : courses)
                    .slice(0, 3)
                    .includes(c),
              )
              .slice(0, 3)}
          />
        </section>
      )}
      <section className="wrap section">
        <Heading title="Meet the faculty" to="/faculty" />
        <FacultyGrid items={faculty.slice(0, 3)} />
      </section>
      <Testimonials />
      <section className="wrap section">
        <Heading title="Frequently asked questions" to="/faq" />
        <Accordion items={faqs.slice(0, 4)} />
      </section>
      <section className="wrap panel row">
        <h2>What will you build first?</h2>
        <Link className="btn" to="/courses">
          Explore Courses <ArrowRight />
        </Link>
      </section>
    </>
  );
}
export function About() {
  return (
    <>
      <Page
        title="About Skill Set"
        intro="Skill Set is a tutorial platform for students who want to learn software development through recorded, faculty-led lessons."
      >
        <div className="grid3">
          {[
            [
              "Our mission",
              "Make programming concepts approachable through examples you can pause, change and run again.",
            ],
            [
              "Our vision",
              "Give learners a path from a first line of code to an independent project.",
            ],
            [
              "Our approach",
              "Follow a faculty demonstration, solve a related problem and use feedback to improve your solution.",
            ],
          ].map(([title, text]) => (
            <article className="card pad" key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </Page>
      <Benefits />
    </>
  );
}
