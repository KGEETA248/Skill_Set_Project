import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Records } from "../profile/Account";
import { account } from "../../api/account";
import { Preview, fileUrl, when } from "./Files";
const lectures = (items) => items.filter((i) => i.kind === "lecture");
const latest = (items) =>
  items
    .filter((i) => i.last_seen)
    .sort((a, b) => b.last_seen.localeCompare(a.last_seen))[0];
function Progress({ items, label }) {
  const list = lectures(items),
    done = list.filter((i) => i.completed_at).length;
  return (
    <div className="stack">
      <small>
        {label} · {done} of {list.length} lectures completed ·{" "}
        {list.length ? Math.floor((100 * done) / list.length) : 0}%
      </small>
      <progress
        className="w-full accent-teal-700"
        aria-label={label}
        value={done}
        max={list.length || 1}
      />
    </div>
  );
}
export function Summary({ order }) {
  return (
    <Records path={"/student/learning/" + order}>
      {({ items }) => {
        const last = latest(lectures(items));
        return items.length ? (
          <>
            <Progress items={items} label="Course learning" />
            {last && (
              <small>
                Last lecture · {last.title} · {when(last.last_seen)}
              </small>
            )}
            <Link className="btn" to={"/student/learning/" + order}>
              {last ? "Continue Learning" : "Start Learning"}
            </Link>
          </>
        ) : (
          <p>No published learning content yet.</p>
        );
      }}
    </Records>
  );
}
function Player({ item, path, save }) {
  const video = useRef(),
    timer = useRef(0),
    queue = useRef(Promise.resolve()),
    ready = useRef(false);
  const [status, set] = useState("Loading video…"),
    [rate, speed] = useState(1);
  function send(sync) {
    const v = video.current;
    if (!v || !ready.current || !Number.isFinite(v.currentTime)) return;
    const body = { file: item.file_id, position: v.currentTime, sync };
    timer.current = Date.now();
    queue.current = queue.current
      .then(() => account(path + "/" + item.id + "/progress", body))
      .then((data) => {
        save(item.id, data);
        set("Position saved");
      })
      .catch((e) => set("Progress unavailable. " + e.message));
  }
  return (
    <div className="stack">
      <video
        ref={video}
        controls
        controlsList="nodownload"
        playsInline
        preload="metadata"
        className="w-full rounded-2xl bg-black"
        aria-label={item.title}
        src={fileUrl(path, item)}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (item.position > 0 && item.position < v.duration - 0.2)
            v.currentTime = item.position;
          set("Ready");
        }}
        onWaiting={() => set("Buffering…")}
        onError={() =>
          set(
            "Playback failed. Refresh to check access or try another compatible browser.",
          )
        }
        onPlaying={() => {
          ready.current = true;
          send(true);
        }}
        onSeeked={() => send(true)}
        onTimeUpdate={(e) => {
          if (
            !e.currentTarget.paused &&
            !e.currentTarget.seeking &&
            Date.now() - timer.current >= 8000
          )
            send(false);
        }}
        onPause={(e) => {
          if (!e.currentTarget.seeking) send(false);
        }}
        onEnded={() => send(false)}
        onKeyDown={(e) => {
          const v = e.currentTarget;
          if (e.key === " ") {
            e.preventDefault();
            if (v.paused) v.play().catch(() => set("Playback unavailable."));
            else v.pause();
          }
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            v.currentTime = Math.max(
              0,
              v.currentTime + (e.key === "ArrowRight" ? 5 : -5),
            );
          }
        }}
      />
      <div className="row">
        <label>
          Playback speed
          <select
            value={rate}
            onChange={(e) => {
              const n = Number(e.target.value);
              speed(n);
              video.current.playbackRate = n;
            }}
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <small>
          {status} ·{" "}
          {Math.min(
            100,
            Math.floor((100 * (item.seconds || 0)) / item.duration),
          )}
          % watched
        </small>
      </div>
      <small>
        Space to play or pause · Arrow keys to seek five seconds. Pause before
        leaving to save your place.
      </small>
    </div>
  );
}
function Classroom({ data, path }) {
  const [updates, change] = useState({}),
    [selected, select] = useState(""),
    [query, search] = useState(""),
    [filter, choose] = useState("");
  const items = data.items.map((i) => ({ ...i, ...updates[i.id] }));
  const list = lectures(items);
  const current =
    list.find((i) => i.id === selected) || latest(list) || list[0];
  const index = list.indexOf(current);
  const subjects = [...new Map(items.map((i) => [i.subject_id, i.subject]))];
  const materials = items.filter(
    (i) =>
      i.kind === "material" &&
      (!filter || i.subject_id === filter) &&
      [i.title, i.description, i.filename, i.topic]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function card(i) {
    return (
      <article key={i.id} className="panel stack">
        <strong>{i.title}</strong>
        <small>
          {i.subject} / {i.module} / {i.topic}
        </small>
        <p>{i.description}</p>
        <Preview item={i} path={path} student />
      </article>
    );
  }
  function go(i) {
    videoPause();
    select(i.id);
  }
  function videoPause() {
    document.querySelector("#private video")?.pause();
  }
  return (
    <>
      <Link className="textlink" to="/student/courses">
        ← My Courses
      </Link>
      <h1>{data.course.title}</h1>
      <Progress items={items} label="Course learning" />
      <p>
        {data.threshold}% distinct viewing completes a lecture. Course criteria
        specify {data.course.lessons ?? "—"} lessons. Learning progress is
        separate from final course completion.
      </p>
      {!items.length && <p>No published learning content yet.</p>}
      {current && (
        <div className="grid gap-6 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.4fr)]">
          <nav aria-label="Curriculum" className="stack min-w-0">
            {subjects.map(([id, name]) => {
              const group = list.filter((i) => i.subject_id === id);
              if (!group.length) return null;
              return (
                <details
                  key={id}
                  className="panel"
                  open={id === current.subject_id}
                >
                  <summary>{name}</summary>
                  <Progress items={group} label="Subject" />
                  {group.map((i, n) => (
                    <div className="stack py-2" key={i.id}>
                      {group[n - 1]?.module_id !== i.module_id && (
                        <strong>{i.module}</strong>
                      )}
                      {group[n - 1]?.topic_id !== i.topic_id && (
                        <small>{i.topic}</small>
                      )}
                      <button
                        className="textlink text-left"
                        aria-current={current.id === i.id ? "step" : undefined}
                        onClick={() => go(i)}
                      >
                        {i.completed_at ? "✓ " : ""}
                        {i.title}
                      </button>
                    </div>
                  ))}
                </details>
              );
            })}
          </nav>
          <section className="stack min-w-0">
            <h2>
              {current.title} {current.completed_at && "· Completed"}
            </h2>
            <Player
              key={current.file_id}
              item={current}
              path={path}
              save={(id, d) => change((old) => ({ ...old, [id]: d }))}
            />
            <p>{current.description}</p>
            <div className="row">
              <button
                className="textlink disabled:opacity-40"
                disabled={!index}
                onClick={() => go(list[index - 1])}
              >
                ← Previous lecture
              </button>
              <button
                className="textlink disabled:opacity-40"
                disabled={index === list.length - 1}
                onClick={() => go(list[index + 1])}
              >
                Next lecture →
              </button>
            </div>
            {items.filter((i) => i.lecture_id === current.id).map(card)}
          </section>
        </div>
      )}
      <h2>Study materials</h2>
      <div className="row">
        <label>
          Search materials
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Subject
          <select value={filter} onChange={(e) => choose(e.target.value)}>
            <option value="">All subjects</option>
            {subjects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {materials.length ? materials.map(card) : <p>No matching materials.</p>}
    </>
  );
}
export function Learn() {
  const { order } = useParams(),
    path = "/student/learning/" + order;
  return (
    <Records path={path}>
      {(data) => <Classroom key={order} data={data} path={path} />}
    </Records>
  );
}
