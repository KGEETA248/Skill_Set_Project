export function up(pgm) {
  pgm.sql(`
ALTER TABLE completion_criteria ADD COLUMN requirements jsonb NOT NULL DEFAULT '{}';
CREATE TABLE award_templates(version int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,settings jsonb NOT NULL,actor uuid REFERENCES users,created_at timestamptz DEFAULT now());
INSERT INTO award_templates(settings) VALUES('{"heading":"Certificate of Completion","wording":"This certifies that the following learner has completed","color":"#136758","logo":true,"signer":"","designation":""}');
CREATE TABLE course_awards(enrollment uuid PRIMARY KEY REFERENCES enrollments(order_id),earned timestamptz NOT NULL DEFAULT now(),snapshot jsonb NOT NULL);
CREATE TABLE certificates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),enrollment uuid NOT NULL REFERENCES course_awards,number text UNIQUE NOT NULL,token uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),template int NOT NULL REFERENCES award_templates,details jsonb NOT NULL,previous uuid UNIQUE REFERENCES certificates,created_at timestamptz DEFAULT now(),issued timestamptz,status text NOT NULL CHECK(status IN ('PENDING','FAILED','VALID','REPLACED','REVOKED')),pdf bytea,attempts int DEFAULT 0,views int DEFAULT 0,checked_at timestamptz,CHECK(status NOT IN ('VALID','REPLACED','REVOKED') OR pdf IS NOT NULL AND issued IS NOT NULL));
CREATE UNIQUE INDEX certificate_active ON certificates(enrollment) WHERE status='VALID';
CREATE UNIQUE INDEX certificate_pending ON certificates(enrollment) WHERE status IN ('PENDING','FAILED');
CREATE INDEX certificate_owner ON certificates(enrollment,created_at);
CREATE TABLE certificate_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,certificate uuid NOT NULL REFERENCES certificates,actor uuid REFERENCES users,action text NOT NULL,reason text,at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE INDEX certificate_audit ON certificate_events(certificate,id);
CREATE TABLE completion_queue(enrollment uuid PRIMARY KEY REFERENCES enrollments(order_id),due timestamptz DEFAULT now());
CREATE FUNCTION completion_dirty() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO completion_queue(enrollment) SELECT order_id FROM enrollments ORDER BY order_id ON CONFLICT(enrollment) DO UPDATE SET due=now();
 RETURN NULL;
END $$;
${["completion_criteria", "enrollments", "student_batch_changes", "learning_items", "learning_files", "assignment_requests", "assignment_evaluations", "assessments", "assignments", "subjects", "modules", "topics", "batches", "courses", "payments"].map((table) => "CREATE TRIGGER completion_dirty AFTER INSERT OR UPDATE ON " + table + " FOR EACH STATEMENT EXECUTE FUNCTION completion_dirty();").join("\n")}
CREATE TRIGGER completion_grade AFTER UPDATE OF result,submitted ON exam_attempts FOR EACH STATEMENT EXECUTE FUNCTION completion_dirty();
CREATE TRIGGER completion_submission AFTER UPDATE OF submitted_at ON assignment_work FOR EACH STATEMENT EXECUTE FUNCTION completion_dirty();
CREATE TRIGGER completion_watched AFTER INSERT OR UPDATE ON lecture_progress FOR EACH ROW WHEN (NEW.completed_at IS NOT NULL) EXECUTE FUNCTION completion_dirty();
CREATE VIEW completion_activities AS
SELECT l.id,s.course_id,m.subject_id,m.id module_id,t.id topic_id,l.batch_id,l.title,'Lesson' kind,f.id file_id,NULL::numeric maximum,NULL::numeric pass,NULL::timestamptz opens
FROM learning_items l JOIN learning_files f ON f.item_id=l.id AND f.replaced_at IS NULL JOIN topics t ON t.id=l.topic_id JOIN modules m ON m.id=t.module_id JOIN subjects s ON s.id=m.subject_id WHERE l.kind='lecture' AND l.status='PUBLISHED'
UNION ALL SELECT id,course_id,subject_id,module_id,topic_id,batch_id,title,'Assignment',NULL,maximum,NULL,available_at FROM assignments WHERE status IN ('PUBLISHED','CLOSED')
UNION ALL SELECT id,course_id,subject_id,module_id,topic_id,batch_id,config->>'title',config->>'kind',NULL,(config->>'total')::numeric,(config->>'pass')::numeric,NULL FROM assessments WHERE status IN ('Published','Closed');
`);
}
export const down = false;
