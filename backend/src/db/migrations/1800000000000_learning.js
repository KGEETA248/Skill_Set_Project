export function up(pgm) {
  pgm.sql(`
 CREATE TABLE learning_items(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES faculty_profiles(user_id),
 topic_id uuid NOT NULL REFERENCES topics(id),batch_id uuid REFERENCES batches(id),
 lecture_id uuid REFERENCES learning_items(id),
 kind text NOT NULL CHECK(kind IN ('lecture','material')),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 description text NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 4000),
 sequence int NOT NULL CHECK(sequence>0),downloadable boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),published_at timestamptz,
 revision int NOT NULL DEFAULT 1 CHECK(revision>0),
 CHECK(kind='material' OR (lecture_id IS NULL AND NOT downloadable)),
 CHECK(lecture_id IS DISTINCT FROM id),CHECK(status!='PUBLISHED' OR published_at IS NOT NULL));
 CREATE INDEX learning_scope ON learning_items(topic_id,batch_id,status);
 CREATE INDEX learning_author ON learning_items(owner_id);
 CREATE INDEX attached_materials ON learning_items(lecture_id);
 CREATE TABLE learning_files(
 id uuid PRIMARY KEY,item_id uuid NOT NULL REFERENCES learning_items(id),
 filename text NOT NULL,mime text NOT NULL,bytes bigint NOT NULL CHECK(bytes>0),
 duration numeric CHECK(duration>0 AND duration<=86400),
 uploaded_at timestamptz NOT NULL DEFAULT now(),replaced_at timestamptz,
 UNIQUE(item_id,id));
 CREATE UNIQUE INDEX one_current_file ON learning_files(item_id) WHERE replaced_at IS NULL;
 CREATE TABLE learning_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,item_id uuid NOT NULL REFERENCES learning_items(id),
 actor_id uuid NOT NULL REFERENCES users(id),action text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),revision int NOT NULL,UNIQUE(item_id,revision));
 CREATE TABLE lecture_progress(
 order_id uuid NOT NULL REFERENCES enrollments(order_id),item_id uuid NOT NULL,file_id uuid NOT NULL,
 FOREIGN KEY(item_id,file_id) REFERENCES learning_files(item_id,id),
 position numeric NOT NULL DEFAULT 0 CHECK(position>=0), watched nummultirange NOT NULL DEFAULT '{}',
 seconds numeric NOT NULL DEFAULT 0 CHECK(seconds>=0),last_seen timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,
 PRIMARY KEY(order_id,item_id,file_id));
 CREATE INDEX progress_by_file ON lecture_progress(file_id);
 `);
}
export const down = false;
