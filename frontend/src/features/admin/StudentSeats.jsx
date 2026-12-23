import { Link } from "react-router-dom";
import { useSave, lookup } from "./Controls";

export function StudentSeats({ db, batch }) {
  const { busy, save, notice } = useSave();
  const pending = db.studentsBySeat.filter(
    (s) => !s.revision && (!batch || s.course_id === batch.course_id),
  );
  const members = batch
    ? db.studentsBySeat.filter((s) => s.revision && s.batch_id === batch.id)
    : [];
  function student(s) {
    const current = lookup(db.batches, s.batch_id);
    const options = db.batches.filter(
      (b) =>
        b.course_id === s.course_id &&
        b.eligible &&
        (b.id === s.batch_id ? !s.revision : b.available > 0),
    );
    const action = s.revision ? "Reassign" : "Allocate";
    function submit(event) {
      event.preventDefault();
      const target = lookup(
        options,
        event.currentTarget.elements.destination.value,
      );
      if (!target) return;
      save(
        "student-batches",
        { order: s.id, revision: s.revision, batch: target.id },
        "POST",
        action + " " + s.full_name + " to " + target.name + "?",
      );
    }
    return (
      <article className="panel stack" key={s.id + ":" + s.revision}>
        <div className="row">
          <Link className="textlink" to={"/admin/students/" + s.user_id}>
            {s.full_name}
          </Link>
          <small>Student ID · {s.student_id}</small>
        </div>
        <p>
          {lookup(db.courses, s.course_id)?.title} ·{" "}
          {s.revision ? "Assigned" : "Reserved"} · {current?.name}
        </p>
        <small>
          Access until {new Date(s.valid_until).toLocaleDateString()}
          {s.revision > 0 &&
            " · Assigned " + new Date(s.changed_at).toLocaleDateString()}
        </small>
        {!s.eligible ? (
          <p>Account, payment or enrollment requires review.</p>
        ) : options.length ? (
          <form className="row" onSubmit={submit}>
            <label>
              Destination batch
              <select
                name="destination"
                required
                disabled={busy}
                defaultValue={
                  options.some((b) => b.id === s.batch_id) ? s.batch_id : ""
                }
              >
                <option value="">Choose a batch</option>
                {options.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {b.starts} to {b.ends} ·{" "}
                    {b.id === s.batch_id
                      ? "Reserved seat"
                      : b.available + " available"}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn" disabled={busy}>
              {action}
            </button>
          </form>
        ) : (
          <p>No eligible {s.revision ? "alternative " : ""}batch available.</p>
        )}
      </article>
    );
  }
  return (
    <section className="stack">
      {notice}
      {batch && (
        <>
          <h2>Allocated students ({members.length})</h2>
          {members.map(student)}
        </>
      )}
      <h2>Awaiting allocation ({pending.length})</h2>
      <p>
        {batch ? "Paid students for this course. " : ""}Reserved seats include
        unfinished checkouts. Confirming a student’s own reservation uses no
        extra seat.
      </p>
      {pending.map(student)}
    </section>
  );
}
