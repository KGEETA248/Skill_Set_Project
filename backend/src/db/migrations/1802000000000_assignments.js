export function up(pgm) {
  pgm.sql(`
CREATE TABLE assignments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),faculty_id uuid NOT NULL REFERENCES faculty_profiles(user_id),
 course_id uuid NOT NULL REFERENCES courses(id),subject_id uuid NOT NULL,module_id uuid REFERENCES modules(id),topic_id uuid REFERENCES topics(id),batch_id uuid,
 FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id),FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),
 CHECK(topic_id IS NULL OR module_id IS NOT NULL),
 title text NOT NULL CHECK(trim(title)<>''), description text NOT NULL CHECK(trim(description)<>''),instructions text NOT NULL CHECK(trim(instructions)<>''),
 maximum numeric NOT NULL CHECK(maximum>0), available_at timestamptz NOT NULL,due_at timestamptz NOT NULL CHECK(due_at>available_at),
 formats text[] NOT NULL CHECK(cardinality(formats)>0 AND formats <@ ARRAY['text','pdf','docx','pptx','txt','jpg','png']),
 allow_late boolean NOT NULL,allow_retry boolean NOT NULL,
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','CLOSED','ARCHIVED')),
 revision int NOT NULL DEFAULT 1 CHECK(revision>0),published_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,maximum));
CREATE INDEX assignments_scope ON assignments(course_id,subject_id,batch_id,status);
CREATE INDEX assignments_owner ON assignments(faculty_id,due_at);
CREATE TABLE assignment_work(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id uuid NOT NULL REFERENCES assignments(id),
 order_id uuid NOT NULL REFERENCES enrollments(order_id),version int NOT NULL CHECK(version>0),revision int NOT NULL DEFAULT 1 CHECK(revision>0),
 answer text NOT NULL,notes text NOT NULL, submitted_at timestamptz,deadline timestamptz,late boolean,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((submitted_at IS NULL AND deadline IS NULL AND late IS NULL) OR
 (submitted_at IS NOT NULL AND deadline IS NOT NULL AND late IS NOT NULL AND late=(submitted_at>deadline))),
 UNIQUE(assignment_id,order_id,version),UNIQUE(assignment_id,id));
CREATE UNIQUE INDEX assignment_single_draft ON assignment_work(assignment_id,order_id) WHERE submitted_at IS NULL;
CREATE INDEX assignment_student ON assignment_work(order_id,assignment_id);
CREATE TABLE assignment_files(
 id uuid PRIMARY KEY,assignment_id uuid NOT NULL REFERENCES assignments(id),work_id uuid,
 FOREIGN KEY(assignment_id,work_id) REFERENCES assignment_work(assignment_id,id),
 uploader_id uuid NOT NULL REFERENCES users(id),filename text NOT NULL,mime text NOT NULL,bytes bigint NOT NULL CHECK(bytes>0),
 uploaded_at timestamptz NOT NULL DEFAULT now(),retired_at timestamptz);
CREATE INDEX assignment_assets ON assignment_files(assignment_id,work_id) WHERE retired_at IS NULL;
CREATE TABLE assignment_evaluations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id uuid NOT NULL,work_id uuid NOT NULL,
 FOREIGN KEY(assignment_id,work_id) REFERENCES assignment_work(assignment_id,id),
 evaluator_id uuid NOT NULL REFERENCES faculty_profiles(user_id),
 revision int NOT NULL CHECK(revision>0),maximum numeric NOT NULL,FOREIGN KEY(assignment_id,maximum) REFERENCES assignments(id,maximum),
 marks numeric NOT NULL CHECK(marks>=0 AND marks<=maximum),feedback text NOT NULL CHECK(trim(feedback)<>''),
 evaluated_at timestamptz NOT NULL DEFAULT now(),released_at timestamptz,UNIQUE(work_id,revision));
CREATE TABLE assignment_requests(
 work_id uuid PRIMARY KEY REFERENCES assignment_work(id),faculty_id uuid NOT NULL REFERENCES faculty_profiles(user_id),
 reason text NOT NULL CHECK(trim(reason)<>''),feedback text NOT NULL CHECK(trim(feedback)<>''),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),due_at timestamptz NOT NULL CHECK(due_at>requested_at));
CREATE TABLE assignment_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, assignment_id uuid NOT NULL REFERENCES assignments(id),
 actor_id uuid NOT NULL REFERENCES users(id),action text NOT NULL,work_id uuid,
 FOREIGN KEY(assignment_id,work_id) REFERENCES assignment_work(assignment_id,id),
 details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE INDEX assignment_log ON assignment_events(assignment_id,created_at DESC);`);
}
export const down = false;
