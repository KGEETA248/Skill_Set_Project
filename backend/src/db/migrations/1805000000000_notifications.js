export function up(pgm) {
  pgm.sql(`
CREATE TABLE tickets(thread uuid PRIMARY KEY REFERENCES threads,reference bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 category text NOT NULL, priority text NOT NULL CHECK(priority IN ('NORMAL','HIGH','URGENT')),admin_id uuid REFERENCES users,order_id uuid REFERENCES checkout_orders,due_at timestamptz);
CREATE INDEX ticket_queue ON tickets(admin_id,category);
CREATE TABLE announcements(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES users,
 title text NOT NULL,body text NOT NULL,priority text NOT NULL CHECK(priority IN ('NORMAL','HIGH','URGENT')),
 audience text NOT NULL CHECK(audience IN ('ALL','ADMIN','FACULTY','STUDENT','ACADEMIC')),
 course_id uuid REFERENCES courses,subject_id uuid,batch_id uuid,
 FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id),FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),
 CHECK((audience='ACADEMIC')=(course_id IS NOT NULL)),file_id uuid UNIQUE REFERENCES comm_files,
 status text NOT NULL CHECK(status IN ('DRAFT','SCHEDULED','PUBLISHED','ARCHIVED')),revision int NOT NULL DEFAULT 1,
 publish_at timestamptz,expires timestamptz,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),
 CHECK(expires IS NULL OR expires>publish_at));
CREATE INDEX scheduled_news ON announcements(status,publish_at);
CREATE TABLE announcement_reads(item uuid REFERENCES announcements,revision int,reader uuid REFERENCES users,at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(item,revision,reader));

CREATE TABLE notice_jobs(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,category text NOT NULL,event text NOT NULL,entity uuid NOT NULL,detail uuid,version int,
 due timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),processed timestamptz,attempts int DEFAULT 0,
 retry_at timestamptz DEFAULT now(),failure text,dedupe text UNIQUE);
CREATE INDEX notice_due ON notice_jobs(due) WHERE processed IS NULL;
CREATE TABLE notice_settings(recipient uuid REFERENCES users,category text,app boolean NOT NULL,email boolean NOT NULL,updated_at timestamptz DEFAULT now(),PRIMARY KEY(recipient,category));
CREATE TABLE notices(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,recipient uuid NOT NULL REFERENCES users,job bigint NOT NULL REFERENCES notice_jobs,
 link text NOT NULL CHECK(link LIKE '/%' AND link NOT LIKE '//%'),priority text NOT NULL DEFAULT 'NORMAL',
 created_at timestamptz NOT NULL DEFAULT now(),seen timestamptz,archived timestamptz,app boolean NOT NULL,
 delivery text NOT NULL CHECK(delivery IN ('OFF','QUEUED','SENDING','SENT','FAILED','SUPPRESSED','UNKNOWN')),
 attempts int NOT NULL DEFAULT 0,retry_at timestamptz DEFAULT now(),diagnostic text,sent_at timestamptz,UNIQUE(recipient,job));
CREATE INDEX inbox ON notices(recipient,id DESC) WHERE app AND archived IS NULL;
CREATE INDEX email_queue ON notices(retry_at) WHERE delivery='QUEUED';

-- Persist only identifiers and fixed labels inside existing domain transactions.
CREATE FUNCTION capture_notice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE k text:=TG_ARGV[0]; label text:=TG_ARGV[1]; src uuid; ref uuid; rev int;
BEGIN
 CASE TG_TABLE_NAME
 WHEN 'users' THEN
   src:=NEW.id;
   IF TG_OP='INSERT' THEN
     IF NEW.role<>'FACULTY' THEN RETURN NEW; END IF;
     label:='Faculty account created';
   ELSIF OLD.verified_at IS NULL AND NEW.verified_at IS NOT NULL THEN label:='Account verified';
   ELSIF NEW.password_hash IS DISTINCT FROM OLD.password_hash OR NEW.status<>OLD.status THEN label:='Account security updated';
   ELSE RETURN NEW; END IF;
 WHEN 'payments','enrollments' THEN src:=NEW.order_id;
 WHEN 'student_batch_changes' THEN src:=NEW.order_id;rev:=NEW.revision;IF rev>1 THEN label:='Batch reassigned';END IF;
 WHEN 'assignment_work' THEN src:=NEW.assignment_id;ref:=NEW.id;IF NEW.version>1 THEN label:='Revised submission received';END IF;
 WHEN 'assignment_evaluations' THEN src:=NEW.assignment_id;ref:=NEW.work_id;
 WHEN 'assignment_requests' THEN SELECT assignment_id INTO src FROM assignment_work WHERE id=NEW.work_id;ref:=NEW.work_id;
 WHEN 'exam_events' THEN src:=NEW.exam;ref:=NEW.attempt;label:=NEW.action;
   IF label='Retake authorized' THEN ref:=(NEW.details->>'enrollment')::uuid;END IF;
 ELSE src:=NEW.id;rev:=NEW.revision;
 END CASE;
 INSERT INTO notice_jobs(category,event,entity,detail,version) VALUES(k,label,src,ref,rev);
 RETURN NEW;
END $$;
CREATE TRIGGER account_notice AFTER INSERT OR UPDATE OF verified_at,password_hash,status ON users FOR EACH ROW EXECUTE FUNCTION capture_notice('ACCOUNT','');
CREATE TRIGGER payment_notice AFTER INSERT ON payments FOR EACH ROW EXECUTE FUNCTION capture_notice('PAYMENT','Test Mode payment verified');
CREATE TRIGGER enrollment_notice AFTER INSERT ON enrollments FOR EACH ROW EXECUTE FUNCTION capture_notice('ENROLLMENT','Enrollment confirmed');
CREATE TRIGGER batch_notice AFTER INSERT ON student_batch_changes FOR EACH ROW EXECUTE FUNCTION capture_notice('BATCH','Batch allocated');
CREATE TRIGGER learning_notice AFTER UPDATE ON learning_items FOR EACH ROW WHEN (NEW.status='PUBLISHED' AND NEW.revision<>OLD.revision) EXECUTE FUNCTION capture_notice('LEARNING','Learning content published or updated');
CREATE TRIGGER library_notice AFTER UPDATE ON library_books FOR EACH ROW WHEN (NEW.status='PUBLISHED' AND OLD.status<>'PUBLISHED') EXECUTE FUNCTION capture_notice('LIBRARY','New library book');
CREATE TRIGGER assignment_notice AFTER UPDATE ON assignments FOR EACH ROW WHEN (NEW.status='PUBLISHED' AND OLD.status<>'PUBLISHED') EXECUTE FUNCTION capture_notice('ASSIGNMENT','Assignment published');
CREATE TRIGGER work_notice AFTER UPDATE ON assignment_work FOR EACH ROW WHEN (NEW.submitted_at IS NOT NULL AND OLD.submitted_at IS NULL) EXECUTE FUNCTION capture_notice('ASSIGNMENT','Assignment submitted');
CREATE TRIGGER revision_notice AFTER INSERT ON assignment_requests FOR EACH ROW EXECUTE FUNCTION capture_notice('ASSIGNMENT','Resubmission requested');
CREATE TRIGGER marks_notice AFTER INSERT ON assignment_evaluations FOR EACH ROW WHEN (NEW.released_at IS NOT NULL) EXECUTE FUNCTION capture_notice('ASSIGNMENT','Evaluation released');
CREATE TRIGGER paper_notice AFTER UPDATE ON assessments FOR EACH ROW WHEN (NEW.status='Published' AND OLD.status<>'Published') EXECUTE FUNCTION capture_notice('EXAMINATION','Assessment published');
CREATE TRIGGER exam_notice AFTER INSERT ON exam_events FOR EACH ROW WHEN (NEW.action IN ('Submitted','Timed out','Evaluation completed','Auto-evaluated','Result published','Retake authorized')) EXECUTE FUNCTION capture_notice('EXAMINATION','');
`);
}
export const down = false;
