import { readFileSync } from "node:fs";
import pg from "pg";
import { env } from "./env.js";
import { logger } from "../common/logger.js";

const preview = process.env.VERCEL_ENV === "preview";
const runtimeRole = preview ? "skill_set_staging_runtime" : "skill_set_runtime";

function configurationError(code) {
  throw Object.assign(new Error("Invalid runtime database configuration."), {
    code,
  });
}

function connectionSettings(value) {
  if (!value) {
    if (preview) configurationError("RUNTIME_DB_URL_MISSING");
    return null;
  }
  if (preview && process.env.DATABASE_URL !== value)
    configurationError("RUNTIME_DB_URL_WHITESPACE");
  if (/^['"]|['"]$/.test(value)) configurationError("RUNTIME_DB_URL_QUOTES");
  if (!/^postgres(?:ql)?:\/\//.test(value))
    configurationError("RUNTIME_DB_URL_SYNTAX");

  let url;
  let user;
  let password;
  let database;
  try {
    url = new URL(value);
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
    database = decodeURIComponent(url.pathname.slice(1));
  } catch (error) {
    configurationError(
      error instanceof URIError
        ? "RUNTIME_DB_URL_ENCODING"
        : "RUNTIME_DB_URL_SYNTAX",
    );
  }
  if (!user) configurationError("RUNTIME_DB_USER_MISSING");
  if (user !== runtimeRole) configurationError("RUNTIME_DB_ROLE_MISMATCH");
  if (!password) configurationError("RUNTIME_DB_PASSWORD_MISSING");
  if (!database || (preview && database !== "skill_set_staging"))
    configurationError("RUNTIME_DB_NAME_MISMATCH");
  if (
    !url.hostname ||
    (preview &&
      (url.hostname !==
        "ep-twilight-dawn-blp3s3as-pooler.c-17.us-east-1.aws.neon.tech" ||
        (url.port && url.port !== "5432")))
  )
    configurationError("RUNTIME_DB_HOST_MISMATCH");
  if (
    preview &&
    (url.searchParams.getAll("sslmode").length !== 1 ||
      !["require", "verify-full"].includes(url.searchParams.get("sslmode")))
  )
    configurationError("RUNTIME_DB_TLS_REQUIRED");

  return {
    host: url.hostname,
    port: Number(url.port || 5432),
    user,
    password,
    database,
  };
}

function createPool(value) {
  const settings = connectionSettings(value);
  if (!settings) return null;
  // Explicit TLS options prevent the URI from overriding server verification.
  const pool = new pg.Pool({
    ...settings,
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    query_timeout: 5000,
  });
  pool.on("error", () => logger.warn("Idle database connection failed"));
  return pool;
}

export const pool = createPool(env.DATABASE_URL);

// Check the actual session before serving requests or starting any workers.
if (pool) {
  try {
    const sql = readFileSync(
      new URL("../../scripts/runtime-permissions.sql", import.meta.url),
      "utf8",
    );
    const permissionsSql = preview
      ? sql.replaceAll("skill_set_runtime", runtimeRole)
      : sql;
    const { rows } = await pool.query(permissionsSql);
    if (
      env.NODE_ENV !== "development" &&
      (
        await pool.query(
          "SELECT has_database_privilege(current_database(),'TEMP') AS temp",
        )
      ).rows[0].temp
    )
      throw Object.assign(
        new Error("Runtime TEMPORARY privilege is forbidden."),
        { code: "RUNTIME_TEMPORARY_PRIVILEGE" },
      );
    const failed = Object.keys(rows[0] ?? {}).filter(
      (k) => rows[0][k] !== true,
    );
    if (rows.length !== 1 || !Object.keys(rows[0]).length || failed.length) {
      console.error("Runtime permission checks failed", failed);
      throw new Error();
    }
  } catch (cause) {
    await pool.end();
    throw new Error("Runtime connection or permission check failed.", {
      cause,
    });
  }
}
