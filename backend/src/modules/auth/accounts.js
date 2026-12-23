import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import { env } from "../../config/env.js";
import {
  audit,
  hash,
  email,
  name,
  phone,
  validate,
  transaction,
  fail,
  passwordPair,
  samePassword,
  password,
  revoke,
} from "../../common/auth.js";
import { sendLink } from "../../integrations/email/send.js";
import { lockActor, destroy } from "../../middleware/access.js";
const fields = { fullName: name, email, phone };
const student = z
  .strictObject({
    ...fields,
    ...passwordPair,
    terms: z.literal(true),
    privacy: z.literal(true),
  })
  .refine(samePassword);
const faculty = z.strictObject({
  ...fields,
  temporaryPassword: password,
  qualification: name,
  experience: z.number().int().min(0).max(100),
  specialization: name,
  biography: z.string().trim().max(2000).default(""),
});
const digest = (value) => createHash("sha256").update(value).digest("hex");
const token = z.string().regex(/^[a-f0-9]{64}$/);
const tableFor = (reset) =>
  reset ? "password_reset_tokens" : "email_verification_tokens";
async function issue(db, id, reset) {
  const raw = randomBytes(32).toString("hex");
  await db.query(
    `INSERT INTO ${tableFor(reset)}(user_id,digest,expires_at) VALUES($1,$2,now()+$3::int*interval '1 minute')
 ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,created_at=now(),expires_at=excluded.expires_at`,
    [id, digest(raw), reset ? env.RESET_MINUTES : env.VERIFY_MINUTES],
  );
  return raw;
}
export async function createAccount(req, res, isFaculty) {
  if (!isFaculty && req.session.uid)
    fail(403, "SIGN_OUT", "Sign out before registering.");
  const input = validate(isFaculty ? faculty : student, req.body);
  const encoded = await hash(
    isFaculty ? input.temporaryPassword : input.password,
  );
  const result = await transaction(async (db) => {
    if (isFaculty) await lockActor(db, req);
    const row = (
      await db.query(
        `INSERT INTO users(full_name,email,password_hash,role,status,must_change_password,terms_at,privacy_at)
 VALUES($1,$2,$3,$4,'PENDING_VERIFICATION',$5,CASE WHEN NOT $5 THEN now() END,CASE WHEN NOT $5 THEN now() END)
 ON CONFLICT(email) DO NOTHING RETURNING id`,
        [
          input.fullName,
          input.email,
          encoded,
          isFaculty ? "FACULTY" : "STUDENT",
          isFaculty,
        ],
      )
    ).rows[0];
    if (!row) {
      if (isFaculty)
        fail(409, "DUPLICATE", "This email is already registered.");
      return null;
    }
    if (isFaculty) {
      await db.query(
        "INSERT INTO faculty_profiles(user_id,phone,qualification,experience,specialization,biography) VALUES($1,$2,$3,$4,$5,$6)",
        [
          row.id,
          input.phone,
          input.qualification,
          input.experience,
          input.specialization,
          input.biography,
        ],
      );
    } else
      await db.query(
        "INSERT INTO student_profiles(user_id,phone) VALUES($1,$2)",
        [row.id, input.phone],
      );
    await audit(
      db,
      isFaculty ? "faculty.created" : "student.registered",
      row.id,
      req.user?.id,
    );
    return issue(db, row.id, false);
  });
  if (result) sendLink(input.email, result, false);
  res
    .status(isFaculty ? 201 : 202)
    .json({
      data: {
        message: isFaculty
          ? "Faculty account created. Email verification and first-login password change are required."
          : "If eligible, verify your email before signing in. You can request a new link.",
      },
    });
}
export function requestLink(reset) {
  return async (req, res) => {
    const input = validate(z.strictObject({ email }), req.body);
    const raw = await transaction(async (db) => {
      const row = (
        await db.query(
          "SELECT id FROM users WHERE email=$1 AND status=$2 FOR UPDATE",
          [input.email, reset ? "ACTIVE" : "PENDING_VERIFICATION"],
        )
      ).rows[0];
      if (row) return issue(db, row.id, reset);
    });
    if (raw) sendLink(input.email, raw, reset);
    res
      .status(202)
      .json({
        data: {
          message:
            "If eligible, check your inbox for a link. Delivery requires configured email.",
        },
      });
  };
}
export function consume(reset) {
  return async (req, res) => {
    const input = validate(
      reset
        ? z.strictObject({ token, ...passwordPair }).refine(samePassword)
        : z.strictObject({ token }),
      req.body,
    );
    const key = digest(input.token);
    const table = tableFor(reset);
    await transaction(async (db) => {
      const user = (
        await db.query(
          `SELECT u.id,u.password_hash FROM users u JOIN ${table} t ON t.user_id=u.id WHERE t.digest=$1 AND u.status=$2 AND t.expires_at>now() FOR UPDATE OF u`,
          [key, reset ? "ACTIVE" : "PENDING_VERIFICATION"],
        )
      ).rows[0];
      if (
        !user ||
        !(
          await db.query(
            `DELETE FROM ${table} WHERE user_id=$1 AND digest=$2 AND expires_at>clock_timestamp()`,
            [user.id, key],
          )
        ).rowCount
      )
        fail(
          400,
          "INVALID_LINK",
          "This link is invalid, expired or already used. Request a new link.",
        );
      if (reset) {
        await db.query("UPDATE users SET password_hash=$2 WHERE id=$1", [
          user.id,
          await hash(input.password),
        ]);
        await revoke(db, user.id);
      } else
        await db.query(
          "UPDATE users SET status='ACTIVE',verified_at=now(),updated_at=now() WHERE id=$1",
          [user.id],
        );
      await audit(
        db,
        reset ? "password.reset" : "email.verified",
        user.id,
        user.id,
      );
    });
    if (reset && req.session.uid) await destroy(req, res);
    res.json({
      data: {
        message: reset
          ? "Password reset. Sign in with your new password."
          : "Email verified. You can sign in now.",
      },
    });
  };
}
