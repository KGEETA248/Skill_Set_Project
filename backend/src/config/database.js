import { readFileSync } from "node:fs";
import pg from "pg";
import { env } from "./env.js";
import { logger } from "../common/logger.js";

function createPool(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname.split(".")[0].endsWith("-pooler") ||
      decodeURIComponent(url.username) !== "skill_set_runtime" ||
      !url.password ||
      url.pathname.length < 2
    )
      throw new Error();
    // Supply explicit fields so URL options cannot override TLS verification.
    const pool = new pg.Pool({
      host: url.hostname,
      port: Number(url.port || 5432),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
      ssl: { rejectUnauthorized: true },
      enableChannelBinding: true,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      query_timeout: 5000,
    });
    pool.on("error", () => logger.warn("Idle database connection failed"));
    return pool;
  } catch {
    throw new Error(
      "A pooled skill_set_runtime DATABASE_URL is required. Check .env.runtime.",
    );
  }
}
export const pool = createPool(env.DATABASE_URL);

// Check the actual session before serving requests or starting any workers.
if (pool) {
  try {
    const sql = readFileSync(
      new URL("../../scripts/runtime-permissions.sql", import.meta.url),
      "utf8",
    );
    const { rows } = await pool.query(sql);
    if (
      env.NODE_ENV !== "development" &&
      (
        await pool.query(
          "SELECT has_database_privilege(current_database(),'TEMP') AS temp",
        )
      ).rows[0].temp
    )
      throw new Error();
    const failed = Object.keys(rows[0] ?? {}).filter(
      (k) => rows[0][k] !== true,
    );
    if (rows.length !== 1 || !Object.keys(rows[0]).length || failed.length) {
      console.error("Runtime permission checks failed", failed);
      throw new Error();
    }
  } catch {
    await pool.end();
    throw new Error(
      "Runtime connection or permission check failed. Check Development credentials and grants.",
    );
  }
}
