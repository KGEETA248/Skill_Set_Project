import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { account } from "../../api/account";
GlobalWorkerOptions.workerSrc = worker;

export default function Reader({ book, url, path, close, student }) {
  const [pdf, load] = useState(null),
    [page, go] = useState(book.page || 1),
    [zoom, scale] = useState(1),
    [width, resize] = useState(0);
  const [status, say] = useState("Loading PDF…"),
    [error, report] = useState(""),
    [marks, update] = useState(book.bookmarks);
  const frame = useRef(null),
    area = useRef(null),
    canvas = useRef(null),
    queue = useRef(Promise.resolve());
  const endpoint = path + "/" + book.id + "/activity";
  useEffect(() => {
    const observer = new ResizeObserver((entries) =>
      resize(Math.floor(entries[0].contentRect.width)),
    );
    observer.observe(area.current);
    frame.current.focus();
    const abort = new AbortController();
    let task;
    async function open() {
      const response = await fetch(url, {
        signal: abort.signal,
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const data = new Uint8Array(await response.arrayBuffer());
      if (abort.signal.aborted) return;
      task = getDocument({
        data,
        useWasm: false,
        useWorkerFetch: false,
        verbosity: 0,
      });
      const doc = await task.promise;
      if (doc.numPages !== book.pages) throw Error();
      if (!abort.signal.aborted) load(doc);
    }
    open().catch(() => {
      if (!abort.signal.aborted)
        say("Cannot open this PDF. Check your access and refresh the book.");
    });
    return () => {
      abort.abort();
      task?.destroy();
    };
  }, [url, book.pages]);
  useEffect(() => {
    if (!pdf || width < 1) return;
    let active = true,
      render,
      timer;
    async function draw() {
      say("Loading page…");
      const p = await pdf.getPage(page);
      if (!active) return;
      const initial = p.getViewport({ scale: 1 });
      const viewport = p.getViewport({ scale: (width * zoom) / initial.width });
      const density = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(12000000 / (viewport.width * viewport.height)),
      );
      const target = canvas.current;
      target.width = Math.max(1, Math.floor(viewport.width * density));
      target.height = Math.max(1, Math.floor(viewport.height * density));
      target.style.width = viewport.width + "px";
      target.style.height = viewport.height + "px";
      render = p.render({
        canvas: target,
        viewport,
        transform: [density, 0, 0, density, 0, 0],
      });
      await render.promise;
      if (!active) return;
      say("");
      area.current.scrollTop = 0;
      if (student)
        timer = setTimeout(() => {
          queue.current = queue.current
            .then(() =>
              account(endpoint, { type: "progress", file: book.file_id, page }),
            )
            .then(() => report(""))
            .catch((e) => report("Position not saved. " + e.message));
        }, 350);
    }
    draw().catch(() => {
      if (active)
        say("This page could not be displayed. Try another page or reload.");
    });
    return () => {
      active = false;
      clearTimeout(timer);
      render?.cancel();
    };
  }, [pdf, page, width, zoom, student, endpoint, book.file_id]);
  async function mark(n, active) {
    try {
      await account(endpoint, {
        type: "bookmark",
        file: book.file_id,
        page: n,
        active,
      });
      update((old) =>
        active
          ? [...new Set([...old, n])].sort((a, b) => a - b)
          : old.filter((v) => v !== n),
      );
      report("");
    } catch (e) {
      report(e.message);
    }
  }
  function key(e) {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowLeft" && page > 1) go(page - 1);
    if (e.key === "ArrowRight" && page < book.pages) go(page + 1);
  }
  return (
    <section
      className="library-reader stack"
      ref={frame}
      tabIndex={0}
      onKeyDown={key}
      aria-label="PDF reader"
    >
      <div className="row">
        <h2>{book.title}</h2>
        <button className="textlink" onClick={close}>
          Close reader
        </button>
      </div>
      <div className="library-tools">
        <button disabled={page <= 1} onClick={() => go(page - 1)}>
          ← Previous
        </button>
        <form
          key={page}
          onSubmit={(e) => {
            e.preventDefault();
            go(Number(e.target.elements.number.value));
          }}
        >
          <input
            aria-label="Go to page"
            name="number"
            required
            type="number"
            min={1}
            max={book.pages}
            defaultValue={page}
          />{" "}
          / {book.pages} <button>Go</button>
        </form>
        <button disabled={page >= book.pages} onClick={() => go(page + 1)}>
          Next →
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom <= 0.5}
          onClick={() => scale(zoom - 0.25)}
        >
          −
        </button>
        <button onClick={() => scale(1)}>Fit width · {zoom * 100}%</button>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => scale(zoom + 0.25)}
        >
          +
        </button>
        {document.fullscreenEnabled && (
          <button
            onClick={() => {
              const change = document.fullscreenElement
                ? document.exitFullscreen()
                : frame.current.requestFullscreen();
              change.catch(() => report("Fullscreen unavailable."));
            }}
          >
            Fullscreen
          </button>
        )}
        {student && pdf && (
          <button onClick={() => mark(page, !marks.includes(page))}>
            {marks.includes(page) ? "Remove bookmark" : "Bookmark page"}
          </button>
        )}
      </div>
      {student && marks.length > 0 && (
        <div className="library-tools">
          Bookmarks{" "}
          {marks.map((n) => (
            <button key={n} onClick={() => go(n)}>
              Page {n}
            </button>
          ))}
        </div>
      )}
      <small role="status">
        {status || error || "Use ← and → to turn pages."}
      </small>
      <div ref={area} className="library-page">
        <canvas
          hidden={!!status}
          ref={canvas}
          aria-label={"Page " + page + " of " + book.pages}
        />
      </div>
    </section>
  );
}
