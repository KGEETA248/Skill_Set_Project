export function up(pgm) {
  pgm.sql(`
CREATE TABLE library_categories(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 description text NOT NULL, active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX library_category_names ON library_categories(lower(trim(name)));
CREATE TABLE library_books(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id),
 category_id uuid NOT NULL REFERENCES library_categories(id),
 title text NOT NULL CHECK(trim(title)<>''),author text NOT NULL CHECK(trim(author)<>''),
 description text NOT NULL,rights text NOT NULL CHECK(trim(rights)<>''),
 language text NOT NULL,publisher text,year int CHECK(year BETWEEN 1 AND 9999),edition text,isbn text,
 downloadable boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
 revision int NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),published_at timestamptz,
 CHECK(status<>'PUBLISHED' OR published_at IS NOT NULL));
CREATE INDEX library_owner ON library_books(owner_id);
CREATE INDEX library_catalogue ON library_books(status,category_id,created_at DESC);
CREATE TABLE library_mappings(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),book_id uuid NOT NULL REFERENCES library_books(id),
 course_id uuid NOT NULL REFERENCES courses(id),subject_id uuid,
 FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id),
 created_at timestamptz NOT NULL DEFAULT now(),ended_at timestamptz);
CREATE UNIQUE INDEX library_mapping ON library_mappings(book_id,course_id,subject_id) NULLS NOT DISTINCT WHERE ended_at IS NULL;
CREATE INDEX library_course ON library_mappings(course_id,subject_id) WHERE ended_at IS NULL;
CREATE TABLE library_files(
 id uuid PRIMARY KEY,book_id uuid NOT NULL REFERENCES library_books(id),uploader_id uuid NOT NULL REFERENCES users(id),
 kind text NOT NULL CHECK(kind IN ('pdf','cover')),filename text NOT NULL,mime text NOT NULL,
 bytes bigint NOT NULL CHECK(bytes>0),pages int,uploaded_at timestamptz NOT NULL DEFAULT now(),replaced_at timestamptz,
 CHECK((kind='pdf' AND mime='application/pdf' AND pages IS NOT NULL AND pages>0) OR (kind='cover' AND mime IN ('image/jpeg','image/png') AND pages IS NULL)));
CREATE UNIQUE INDEX library_current ON library_files(book_id,kind) WHERE replaced_at IS NULL;
CREATE TABLE library_saved(
 student_id uuid REFERENCES student_profiles(user_id),book_id uuid REFERENCES library_books(id),
 active boolean NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(student_id,book_id));
CREATE TABLE library_progress(
 student_id uuid REFERENCES student_profiles(user_id),file_id uuid REFERENCES library_files(id),
 page int NOT NULL CHECK(page>0),last_read timestamptz NOT NULL DEFAULT now(),hidden boolean NOT NULL DEFAULT false,
 PRIMARY KEY(student_id,file_id));
CREATE TABLE library_bookmarks(
 student_id uuid REFERENCES student_profiles(user_id),file_id uuid REFERENCES library_files(id),
 page int CHECK(page>0),active boolean NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(student_id,file_id,page));
CREATE TABLE library_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,book_id uuid NOT NULL REFERENCES library_books(id),
 actor_id uuid NOT NULL REFERENCES users(id),file_id uuid REFERENCES library_files(id),action text NOT NULL,
 revision int NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX library_activity ON library_events(book_id,action,created_at DESC);
CREATE INDEX library_recent ON library_events(created_at DESC);`);
}
export const down = false;
