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
      !url.username ||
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
    logger.warn("Invalid pooled DATABASE_URL");
    return null;
  }
}
export const pool = createPool(env.DATABASE_URL);
