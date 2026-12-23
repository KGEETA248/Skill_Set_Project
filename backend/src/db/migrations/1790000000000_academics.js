export function up(pgm) {
  const base =
    "id uuid PRIMARY KEY DEFAULT gen_random_uuid(),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()";
  const slug =
    "slug text UNIQUE NOT NULL CHECK(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')";
  const course = "course_id uuid NOT NULL REFERENCES courses(id)";
  pgm.sql(`
 CREATE TABLE course_categories(${base},${slug},name text NOT NULL CHECK(trim(name)<>''),description text NOT NULL,status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE','ARCHIVED')));
 CREATE UNIQUE INDEX category_name ON course_categories(lower(trim(name)));
 CREATE TABLE courses(${base},${slug},category_id uuid NOT NULL REFERENCES course_categories(id),title text NOT NULL CHECK(trim(title)<>''),summary text NOT NULL,description text NOT NULL,objectives text NOT NULL,eligibility text NOT NULL,prerequisites text NOT NULL,weeks int NOT NULL CHECK(weeks>0),access_days int NOT NULL CHECK(access_days>0),thumbnail text NOT NULL,featured boolean NOT NULL DEFAULT false,status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','UNPUBLISHED','ARCHIVED')));
 CREATE INDEX course_catalogue ON courses(status,category_id);
 CREATE TABLE fee_configurations(${base},${course},version int NOT NULL CHECK(version>0),currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),fee bigint NOT NULL CHECK(fee BETWEEN 1 AND 999999999999),discount bigint NOT NULL CHECK(discount>=0 AND discount<fee),UNIQUE(course_id,version));
 CREATE TABLE completion_criteria(${base},${course},version int NOT NULL CHECK(version>0),lessons int NOT NULL CHECK(lessons>=0),assignments int NOT NULL CHECK(assignments>=0),exams int NOT NULL CHECK(exams>=0),passing int NOT NULL CHECK(passing BETWEEN 0 AND 100),UNIQUE(course_id,version));
 `);
  for (const [table, parent, extra] of [
    [
      "subjects",
      "course_id uuid NOT NULL REFERENCES courses(id)",
      "code text NOT NULL, UNIQUE(course_id,id),",
    ],
    ["modules", "subject_id uuid NOT NULL REFERENCES subjects(id)", ""],
    ["topics", "module_id uuid NOT NULL REFERENCES modules(id)", ""],
  ]) {
    pgm.sql(`CREATE TABLE ${table}(${base},${parent},${extra}name text NOT NULL CHECK(trim(name)<>''),description text NOT NULL,position int NOT NULL CHECK(position>0),archived boolean NOT NULL DEFAULT false);
 CREATE UNIQUE INDEX ${table}_name ON ${table}(${parent.split(" ")[0]},lower(trim(name)));`);
  }
  pgm.sql(`
 CREATE UNIQUE INDEX subject_code ON subjects(course_id,lower(trim(code)));
 CREATE TABLE batches(${base},${course},name text NOT NULL CHECK(trim(name)<>''),description text NOT NULL,starts date NOT NULL,ends date NOT NULL CHECK(ends>=starts),capacity int NOT NULL CHECK(capacity>0),status text NOT NULL DEFAULT 'UPCOMING' CHECK(status IN ('UPCOMING','ACTIVE','COMPLETED','CANCELLED')),UNIQUE(course_id,id));
 CREATE UNIQUE INDEX batch_name ON batches(course_id,lower(trim(name)));
 CREATE INDEX batch_status ON batches(status,course_id);
 CREATE TABLE faculty_assignments(${base},${course},faculty_id uuid NOT NULL REFERENCES faculty_profiles(user_id),subject_id uuid,batch_id uuid,public_profile boolean NOT NULL DEFAULT false,ended_at timestamptz,
 FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id),FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id));
 CREATE UNIQUE INDEX current_scope ON faculty_assignments(faculty_id,course_id,subject_id,batch_id) NULLS NOT DISTINCT WHERE ended_at IS NULL;
 CREATE INDEX assignment_course ON faculty_assignments(course_id,subject_id,batch_id) WHERE ended_at IS NULL;
 `);
}
export const down = false;
