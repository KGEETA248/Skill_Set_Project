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
  } catch (error) {
    previewApp = undefined;
    const code = error.cause?.code ?? error.code;
    const reason = error.message?.startsWith("Invalid runtime DATABASE_URL")
      ? "invalid_runtime_database_url"
      : /^[A-Z0-9_]{3,40}$/.test(code ?? "")
        ? code
        : error.message?.startsWith(
              "Runtime connection or permission check failed",
            )
          ? "database_permission_or_connection"
          : "application_import";
    console.error("Skill Set Preview API could not initialize", reason);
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
