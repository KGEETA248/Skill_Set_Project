export function up(pgm) {
  pgm.sql(`
 CREATE TABLE student_batch_changes (
 order_id uuid NOT NULL REFERENCES enrollments(order_id),
 revision integer NOT NULL CHECK(revision>0),
 previous_seat uuid NOT NULL REFERENCES batches(id),
 batch_id uuid NOT NULL REFERENCES batches(id),
 actor_id uuid NOT NULL REFERENCES users(id),
 changed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,revision),
 CHECK(revision=1 OR previous_seat<>batch_id)
 );
 `);
}
export const down = false;
