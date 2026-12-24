import { startNotices } from "./modules/communication/worker.js";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/database.js";
import { logger } from "./common/logger.js";
const server = app.listen(env.PORT, () =>
  logger.info({ port: env.PORT }, "API listening"),
);
server.on("error", (err) => {
  logger.fatal({ code: err.code }, "API startup failed");
  process.exitCode = 1;
});
server.once("listening", startNotices);
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  logger.info("Stopping API");
  setTimeout(() => process.exit(1), 15000).unref();
  server.close(async (err) => {
    try {
      await pool?.end();
    } catch {
      process.exitCode = 1;
    }
    if (err) process.exitCode = 1;
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
