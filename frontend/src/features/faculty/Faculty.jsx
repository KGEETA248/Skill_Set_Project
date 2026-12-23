import { useState } from "react";
import { useParams } from "react-router-dom";
import { useCatalogue } from "../public/catalogue";
import {
  Page,
  SearchBar,
  Select,
  FacultyGrid,
  CourseGrid,
  Missing,
  CatalogueState,
} from "../../components/ui";
export function Faculty() {
  const [query, set] = useState("");
  const [area, choose] = useState("");
  const state = useCatalogue();
  const items = state.faculty.filter(
    (p) =>
      (!area || p.area === area) &&
      (p.name + " " + p.area)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Page
      title="Our Faculty"
      intro="Meet the instructors behind published courses."
    >
      <SearchBar
        label="Search faculty or specializations"
        value={query}
        onChange={set}
      />
      <Select
        label="Specialization"
        options={[...new Set(state.faculty.map((p) => p.area))]}
        value={area}
        onChange={choose}
      />
      <button
        className="textlink"
        onClick={() => {
          set("");
          choose("");
        }}
      >
        Clear filters
      </button>
      {state.loading || state.error ? (
        <CatalogueState state={state} />
      ) : (
        <FacultyGrid items={items} />
      )}
    </Page>
  );
}
export function Profile() {
  const { id } = useParams();
  const state = useCatalogue();
  if (state.error || state.loading)
    return (
      <Page title="Faculty">
        <CatalogueState state={state} />
      </Page>
    );
  const person = state.faculty.find((p) => p.id === id);
  if (!person) return <Missing />;
  return (
    <Page title={person.name} intro={person.area}>
      <p>
        {person.degree} · {person.years} years of experience
      </p>
      <p>{person.bio}</p>
      <h2>Courses</h2>
      <CourseGrid
        items={state.courses.filter((c) => c.teachers.some((p) => p.id === id))}
      />
    </Page>
  );
}
