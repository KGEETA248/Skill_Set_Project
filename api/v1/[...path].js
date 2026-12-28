let previewApp;

export default async function handler(req, res) {
  if (process.env.VERCEL_ENV !== "preview") {
    res.writeHead(404, { "Cache-Control": "no-store" });
    res.end();
    return;
  }

  try {
    previewApp ??= import("../../backend/src/app.js").then(({ app }) => {
      app.set("trust proxy", 1);
      return app;
    });
    const app = await previewApp;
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
