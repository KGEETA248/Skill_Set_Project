export function up(pgm) {
  pgm.sql(`
CREATE TABLE exam_questions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),faculty_id uuid NOT NULL REFERENCES faculty_profiles(user_id),course_id uuid NOT NULL REFERENCES courses(id),subject_id uuid NOT NULL,module_id uuid REFERENCES modules(id),topic_id uuid REFERENCES topics(id),batch_id uuid,FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id), FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),revision int NOT NULL DEFAULT 1,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),body jsonb NOT NULL,archived boolean NOT NULL DEFAULT false);
CREATE INDEX question_owner ON exam_questions(faculty_id,subject_id);
CREATE TABLE assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),faculty_id uuid NOT NULL REFERENCES faculty_profiles(user_id),course_id uuid NOT NULL REFERENCES courses(id),subject_id uuid NOT NULL,module_id uuid REFERENCES modules(id),topic_id uuid REFERENCES topics(id),batch_id uuid,FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id), FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),revision int NOT NULL DEFAULT 1,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),config jsonb NOT NULL,paper jsonb NOT NULL,opens timestamptz NOT NULL,ends timestamptz NOT NULL CHECK(ends>opens),status text NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft','Published','Closed','Archived')));
CREATE INDEX assessment_scope ON assessments(course_id,batch_id,status);
CREATE TABLE exam_attempts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),exam uuid NOT NULL REFERENCES assessments(id),enrollment uuid NOT NULL REFERENCES enrollments(order_id),num int NOT NULL CHECK(num>0),started timestamptz NOT NULL,deadline timestamptz NOT NULL CHECK(deadline>started),paper jsonb NOT NULL,answers jsonb NOT NULL DEFAULT '{}',revision int NOT NULL DEFAULT 0,submitted timestamptz,timeout boolean DEFAULT false,grade jsonb,result jsonb,UNIQUE(exam,enrollment,num));
CREATE UNIQUE INDEX single_exam_run ON exam_attempts(exam,enrollment) WHERE submitted IS NULL;
CREATE INDEX exam_expiry ON exam_attempts(deadline) WHERE submitted IS NULL;
CREATE TABLE exam_grants(exam uuid REFERENCES assessments(id),enrollment uuid REFERENCES enrollments(order_id),extra int NOT NULL CHECK(extra>0),PRIMARY KEY(exam,enrollment));
CREATE TABLE exam_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,exam uuid REFERENCES assessments(id),question uuid REFERENCES exam_questions(id),attempt uuid REFERENCES exam_attempts(id),actor uuid REFERENCES users(id),action text NOT NULL,details jsonb,at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE INDEX exam_history ON exam_events(exam,at DESC);
`);
}
export const down = false;
