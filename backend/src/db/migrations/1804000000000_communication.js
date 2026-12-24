export function up(pgm) {
  pgm.sql(`
CREATE VIEW comm_members AS
SELECT o.user_id,o.course_id,o.id order_id,e.valid_until,
 CASE WHEN EXISTS(SELECT 1 FROM student_batch_changes x WHERE x.order_id=o.id) THEN o.batch_id END batch_id
 FROM checkout_orders o JOIN enrollments e ON e.order_id=o.id JOIN users u ON u.id=o.user_id
 JOIN courses c ON c.id=o.course_id WHERE e.valid_until>now() AND u.status='ACTIVE' AND c.status<>'ARCHIVED';

CREATE FUNCTION teaching(uid uuid,cid uuid,sid uuid,bid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM faculty_assignments a JOIN users u ON u.id=a.faculty_id
 WHERE a.faculty_id=uid AND u.status='ACTIVE' AND a.course_id=cid AND a.ended_at IS NULL
 AND (a.subject_id IS NULL OR a.subject_id=sid) AND (a.batch_id IS NULL OR a.batch_id=bid))
$$;

CREATE FUNCTION studying(uid uuid,cid uuid,bid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM comm_members e WHERE e.user_id=uid AND e.course_id=cid AND (bid IS NULL OR e.batch_id=bid))
$$;

CREATE FUNCTION comm_scope(cid uuid,sid uuid,bid uuid,mid uuid DEFAULT NULL,tid uuid DEFAULT NULL,lid uuid DEFAULT NULL) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM courses WHERE id=cid AND status<>'ARCHIVED')
 AND (sid IS NULL OR EXISTS(SELECT 1 FROM subjects WHERE id=sid AND course_id=cid AND NOT archived))
 AND (bid IS NULL OR EXISTS(SELECT 1 FROM batches WHERE id=bid AND course_id=cid AND status IN ('ACTIVE','UPCOMING')))
 AND (mid IS NULL OR EXISTS(SELECT 1 FROM modules WHERE id=mid AND subject_id=sid AND NOT archived))
 AND (tid IS NULL OR EXISTS(SELECT 1 FROM topics WHERE id=tid AND module_id=mid AND NOT archived))
 AND (lid IS NULL OR EXISTS(SELECT 1 FROM learning_items i JOIN learning_files f ON f.item_id=i.id AND f.replaced_at IS NULL
 WHERE i.id=lid AND i.topic_id=tid AND i.kind='lecture' AND i.status='PUBLISHED' AND (i.batch_id IS NULL OR i.batch_id=bid)))
$$;

CREATE TABLE comm_files(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users,filename text NOT NULL,mime text NOT NULL,bytes int NOT NULL CHECK(bytes>0),created_at timestamptz DEFAULT now(),claimed boolean NOT NULL DEFAULT false);

CREATE TABLE threads(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text NOT NULL CHECK(kind IN ('doubts','chat','support')),
 owner_id uuid NOT NULL REFERENCES users,faculty_id uuid REFERENCES faculty_profiles(user_id),
 course_id uuid REFERENCES courses,subject_id uuid,batch_id uuid,module_id uuid REFERENCES modules,topic_id uuid REFERENCES topics,lecture_id uuid REFERENCES learning_items,
 FOREIGN KEY(course_id,subject_id) REFERENCES subjects(course_id,id),FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),
 visibility text NOT NULL DEFAULT 'PRIVATE' CHECK(visibility IN ('PRIVATE','COURSE','BATCH')),
 title text NOT NULL, status text NOT NULL DEFAULT 'OPEN',created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 first_reply timestamptz,resolved_at timestamptz, responder uuid REFERENCES users,
 CHECK(kind='support' OR (course_id IS NOT NULL AND subject_id IS NOT NULL)),
 CHECK((kind='chat')=(faculty_id IS NOT NULL)),CHECK(visibility='PRIVATE' OR (kind='doubts' AND (visibility='BATCH')=(batch_id IS NOT NULL))),
 CHECK(status='OPEN' OR kind='doubts' AND status IN ('AWAITING_RESPONSE','ANSWERED','RESOLVED','REOPENED','CLOSED')
 OR kind='support' AND status IN ('IN_PROGRESS','WAITING_FOR_USER','RESOLVED','REOPENED','CLOSED')));
CREATE UNIQUE INDEX chat_pair ON threads(owner_id,faculty_id,course_id,subject_id,batch_id) NULLS NOT DISTINCT WHERE kind='chat';
CREATE INDEX threads_list ON threads(kind,updated_at DESC);
CREATE INDEX threads_owner ON threads(owner_id,kind);
CREATE INDEX chat_teacher ON threads(faculty_id) WHERE kind='chat';

CREATE TABLE posts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,thread uuid NOT NULL REFERENCES threads,
 sender uuid NOT NULL REFERENCES users,request_id uuid NOT NULL,body text NOT NULL CHECK(length(body) BETWEEN 1 AND 5000),
 file_id uuid UNIQUE REFERENCES comm_files,internal boolean NOT NULL DEFAULT false,hidden boolean NOT NULL DEFAULT false,
 at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(sender,request_id),UNIQUE(thread,id));
CREATE INDEX thread_posts ON posts(thread,id DESC);
CREATE TABLE chat_reads(thread uuid REFERENCES threads,reader uuid REFERENCES users,last_id bigint NOT NULL,at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(thread,reader),FOREIGN KEY(thread,last_id) REFERENCES posts(thread,id));
CREATE TABLE thread_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,thread uuid NOT NULL REFERENCES threads,actor uuid NOT NULL REFERENCES users,action text NOT NULL,at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE INDEX thread_history ON thread_events(thread,id);
CREATE TABLE post_reports(post bigint REFERENCES posts,reporter uuid REFERENCES users,reason text NOT NULL,at timestamptz NOT NULL DEFAULT now(),reviewer uuid REFERENCES users,reviewed timestamptz,PRIMARY KEY(post,reporter));
`);
}
export const down = false;
