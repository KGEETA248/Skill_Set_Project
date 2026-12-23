import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { z } from "zod";
import { pool } from "../src/config/database.js";
import {
  audit,
  hash,
  email,
  name,
  password,
  transaction,
} from "../src/common/auth.js";

const fields = {
  ADMIN_NAME: name,
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
};
const schema = z.object(fields);
const invalid = {
  ADMIN_NAME: "Enter a name of 2–120 characters.",
  ADMIN_EMAIL: "Enter a valid email address.",
  ADMIN_PASSWORD: "Use 15–128 characters. A blank password is not allowed.",
};

class BootstrapError extends Error {}

async function promptForAdmin() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new BootstrapError(
      "Interactive entry requires a terminal. Open PowerShell in VS Code.",
    );
  }

  // Mute password echo, including redraws. Never add answers to readline history.
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  const controller = new AbortController();
  const cancel = () => controller.abort();
  rl.once("SIGINT", cancel);
  rl.once("close", cancel);
  async function ask(label, secret = false) {
    hidden = secret;
    if (secret) process.stdout.write(label);
    try {
      return await rl.question(secret ? "" : label, {
        signal: controller.signal,
      });
    } finally {
      if (secret) process.stdout.write("\n");
    }
  }
  try {
    console.log(
      "Initial Admin setup. Password entry is hidden. Press Enter after each field or Ctrl+C to cancel.",
    );
    const ADMIN_NAME = await ask("Admin full name: ");
    const ADMIN_EMAIL = await ask("Admin email: ");
    const ADMIN_PASSWORD = await ask(
      "Admin password (15–128 characters): ",
      true,
    );
    const confirmation = await ask("Confirm password: ", true);
    if (ADMIN_PASSWORD !== confirmation)
      throw new BootstrapError("Passwords do not match. Run setup again.");
    return { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD };
  } finally {
    rl.close();
    output.end();
  }
}

async function credentials() {
  const input = {};
  for (const key of Object.keys(fields)) {
    input[key] = process.env[key];
    delete process.env[key];
  }
  const interactive =
    process.argv.includes("--interactive") ||
    (process.stdin.isTTY &&
      process.stdout.isTTY &&
      Object.values(input).every((v) => !v?.trim()));
  const raw = interactive ? await promptForAdmin() : input;
  const result = schema.safeParse(raw);
  if (!result.success) {
    const keys = new Set(result.error.issues.map((issue) => issue.path[0]));
    const messages = [...keys].map((key) =>
      raw[key]?.trim()
        ? key + " is invalid. " + invalid[key]
        : key + " is missing or blank.",
    );
    throw new BootstrapError(
      messages.join("\n") +
        "\nFor guided setup from the project root run npm.cmd run admin:bootstrap -w backend -- --interactive",
    );
  }
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = result.data;
  let encoded;
  try {
    encoded = await hash(ADMIN_PASSWORD);
  } catch {
    throw new BootstrapError(
      "Password hashing failed. Check the backend Argon2 installation.",
    );
  }
  return { fullName: ADMIN_NAME, address: ADMIN_EMAIL, encoded };
}

function diagnostic(error) {
  if (error instanceof BootstrapError) return error.message;
  if (error?.name === "AbortError") return "Setup cancelled.";
  const code = error?.code;
  if (code === "23505" && error.constraint === "users_email_key")
    return "That email is already registered. No existing account was changed.";
  if (code === "42501" || code === "25006")
    return "Database access denied. Check users and audit_logs permissions and the writable development endpoint.";
  if (code === "42P01" || code === "42703")
    return "Required database table or column is missing. Check the selected database and schema.";
  if (
    /^(08|28|3D000|57P0|53|E[A-Z]+|CERT_|UNABLE_|SELF_)/.test(code || "") ||
    /timeout|timed out|connection terminated|connection closed/i.test(
      error?.message || "",
    )
  )
    return "Database connection failed. Check the pooled DATABASE_URL, network, TLS and database access.";
  return "Unexpected database error. Check the development database and confirm Admin status before retrying.";
}

try {
  const { fullName, address, encoded } = await credentials();
  if (!pool)
    throw new BootstrapError(
      "Database connection unavailable. Check the pooled DATABASE_URL in backend/.env.",
    );
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(704202)");
    if (
      (await db.query("SELECT 1 FROM users WHERE role='ADMIN' LIMIT 1"))
        .rowCount
    )
      throw new BootstrapError(
        "An administrator already exists. Initial setup cannot create another.",
      );
    const result = await db.query(
      "INSERT INTO users(full_name,email,password_hash,role,status,verified_at) VALUES($1,$2,$3,'ADMIN','ACTIVE',now()) RETURNING id",
      [fullName, address, encoded],
    );
    await audit(db, "admin.bootstrap", result.rows[0].id);
  });
  console.log("Initial administrator created. Sign in at /login.");
} catch (error) {
  console.error(diagnostic(error));
  process.exitCode = 1;
} finally {
  for (const key of Object.keys(fields)) delete process.env[key];
  await pool
    ?.end()
    .catch(() => console.error("Database connection cleanup failed."));
}
