import session from "express-session";
import connectPg from "connect-pg-simple";
import { rateLimit } from "express-rate-limit";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { pool } from "../config/database.js";
import { env, production } from "../config/env.js";
import { logger } from "../common/logger.js";
import { accountSQL, fail, AuthError } from "../common/auth.js";
const Store = connectPg(session);
const cookie = {
  httpOnly: true,
  secure: production,
  sameSite: "lax",
  path: "/",
};
const enabled = pool && env.SESSION_SECRET;
export const sessions = enabled
  ? session({
      store: new Store({
        pool,
        tableName: "sessions",
        createTableIfMissing: false,
        disableTouch: true,
        errorLog: () => logger.error("Session store unavailable"),
      }),
      name: env.SESSION_COOKIE_NAME,
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      rolling: false,
      cookie: { ...cookie, maxAge: env.SESSION_MINUTES * 60000 },
    })
  : () =>
      fail(
        503,
        "AUTH_UNAVAILABLE",
        "Authentication needs database and session configuration.",
      );
export function limit(count) {
  return rateLimit({
    windowMs: 15 * 60000,
    limit: count,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new AuthError(
          429,
          "TOO_MANY_REQUESTS",
          "Too many attempts. Please wait 15 minutes.",
        ),
      ),
  });
}
export const nonce = () => randomBytes(32).toString("hex");
export function csrf(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const value = req.get("X-CSRF-Token") || "";
  if (
    req.get("Origin") !== env.APP_ORIGIN ||
    !(
      req.is("application/json") ||
      (req.method === "PUT" &&
        /^\/(?:me\/communication\/uploads\/[a-f0-9-]{36}\/files|faculty\/learning\/[a-f0-9-]{36}\/file|(?:admin|faculty)\/library\/[a-f0-9-]{36}\/(?:pdf|cover)|(?:faculty|student)\/assignments\/[a-f0-9-]{36}\/files)$/.test(
          req.originalUrl.split("?")[0].slice("/api/v1".length),
        ) &&
        req.is("application/octet-stream"))
    ) ||
    !req.session.csrf ||
    !/^[a-f0-9]{64}$/.test(value) ||
    !timingSafeEqual(Buffer.from(value), Buffer.from(req.session.csrf))
  )
    fail(403, "CSRF", "Refresh the page and try again.");
  next();
}
export async function destroy(req, res) {
  await new Promise((resolve, reject) =>
    req.session.destroy((error) => (error ? reject(error) : resolve())),
  );
  res.clearCookie(env.SESSION_COOKIE_NAME, cookie);
}
export async function establish(req, row) {
  await new Promise((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
  Object.assign(req.session, {
    uid: row.id,
    expiresAt: Date.now() + env.SESSION_MINUTES * 60000,
    version: row.session_version,
    csrf: nonce(),
  });
  await new Promise((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
}
export async function authenticate(req, res, next) {
  const { uid, version } = req.session;
  const user =
    uid && (await pool.query(accountSQL + " WHERE u.id=$1", [uid])).rows[0];
  if (
    !user ||
    !(req.session.expiresAt > Date.now()) ||
    user.status !== "ACTIVE" ||
    !user.verified_at ||
    user.session_version !== version
  ) {
    if (uid) await destroy(req, res);
    fail(401, "SESSION_EXPIRED", "Please sign in again.");
  }
  req.user = user;
  next();
}
export function changed(req, res, next) {
  if (req.user.must_change_password)
    fail(403, "CHANGE_REQUIRED", "Change your temporary password first.");
  next();
}
export const role = (allowed) => (req, res, next) => {
  if (req.user.role !== allowed) fail(403, "FORBIDDEN", "Access denied.");
  next();
};
export function own(req, id) {
  if (id !== req.user.id) fail(403, "FORBIDDEN", "Access denied.");
}
export async function lockActor(db, req) {
  const result = await db.query(
    "SELECT id FROM users WHERE id=$1 AND session_version=$2 AND status='ACTIVE' AND role=$3 AND verified_at IS NOT NULL FOR UPDATE",
    [req.user.id, req.session.version, req.user.role],
  );
  if (!result.rowCount) fail(401, "SESSION_EXPIRED", "Please sign in again.");
}
