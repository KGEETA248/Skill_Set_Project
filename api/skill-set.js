let previewApp;

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV !== "preview") {
    res.writeHead(404, { "Cache-Control": "no-store" });
    res.end();
    return;
  }

  try {
    previewApp ??= import("../backend/src/app.js").then(({ app }) => {
      app.set("trust proxy", 1);
      return app;
    });
    const app = await previewApp;
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith("/api/v1/")) {
      const path = url.searchParams.get("__skill_set_path");
      if (!path || !path.startsWith("/api/v1/")) {
        res.writeHead(404, { "Cache-Control": "no-store" });
        res.end();
        return;
      }
      url.pathname = path;
    }
    url.searchParams.delete("__skill_set_path");
    req.url = url.pathname + url.search;
    app(req, res);
  } catch {
    previewApp = undefined;
    console.error("Skill Set Preview API could not initialize");
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(503, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ error: { message: "API unavailable." } }));
  }
}
