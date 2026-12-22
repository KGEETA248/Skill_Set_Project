import { useState } from "react";
import { useParams } from "react-router-dom";
import { faculty, courses } from "../public/data";
import {
  Page,
  SearchBar,
  Select,
  FacultyGrid,
  CourseGrid,
  Missing,
} from "../../components/ui";
export function Faculty() {
  const [query, set] = useState("");
  const [area, choose] = useState("");
  const items = faculty.filter(
    (p) =>
      (!area || p.area === area) &&
      (p.name + " " + p.area)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Page
      title="Our Faculty"
      intro="Demo profiles with illustrative stock portraits. Names, qualifications and experience are fictional."
    >
      <SearchBar
        label="Search faculty or specializations"
        value={query}
        onChange={set}
      />
      <Select
        label="Specialization"
        options={faculty.map((p) => p.area)}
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
      <FacultyGrid items={items} />
    </Page>
  );
}
export function Profile() {
  const { id } = useParams();
  const person = faculty.find((p) => p.id === id);
  if (!person) return <Missing />;
  return (
    <Page
      title={person.name}
      intro="Fictional demo profile · Stock portrait and sample qualifications"
    >
      <div className="icon-label">
        <img className="portrait" src={person.photo} alt="" />
        <div>
          <h2>{person.area}</h2>
          <p>
            {person.degree} · {person.years} years
          </p>
        </div>
      </div>
      <p>{person.bio}</p>
      <h2>Assigned sample courses</h2>
      <CourseGrid items={courses.filter((c) => c.teacher === person)} />
    </Page>
  );
}
