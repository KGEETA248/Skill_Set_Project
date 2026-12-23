import argon2 from "argon2";
import { z } from "zod";
import { pool } from "../config/database.js";
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const name = z.string().trim().min(2).max(120);
export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{7,15}$/);
export const password = z
  .string()
  .min(15)
  .max(128)
  .refine((s) => !!s.trim());
export const passwordPair = { password, confirmPassword: z.string().max(128) };
export const samePassword = (body) => body.password === body.confirmPassword;
export const hash = (value) =>
  argon2.hash(value, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
export function fail(status, code, message) {
  throw new AuthError(status, code, message);
}
export class AuthError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function validate(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success)
    fail(
      400,
      "INVALID_INPUT",
      "Check the required fields, email, phone and matching passwords.",
    );
  return result.data;
}
export async function transaction(work) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const value = await work(db);
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export function audit(db, event, target, actor = null) {
  return db.query(
    "INSERT INTO audit_logs(event,target_id,actor_id) VALUES($1,$2,$3)",
    [event, target, actor],
  );
}
export async function revoke(db, id) {
  await db.query(
    "UPDATE users SET session_version=session_version+1,updated_at=now() WHERE id=$1",
    [id],
  );
  await db.query("DELETE FROM sessions WHERE sess->>'uid'=$1", [id]);
  await db.query("DELETE FROM password_reset_tokens WHERE user_id=$1", [id]);
}
export function identity(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    mustChange: row.must_change_password,
    studentId: row.student_id,
    facultyId: row.faculty_id,
  };
}
export const accountSQL = `SELECT u.id,u.full_name,u.email,u.role,u.status,u.verified_at,u.session_version,u.must_change_password,
s.student_id,f.faculty_id,coalesce(s.phone,f.phone) phone,f.qualification,f.experience,f.specialization,f.biography
FROM users u LEFT JOIN student_profiles s ON s.user_id=u.id LEFT JOIN faculty_profiles f ON f.user_id=u.id`;
