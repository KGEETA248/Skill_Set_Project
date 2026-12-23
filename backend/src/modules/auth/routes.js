import { Router } from "express";
import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  accountSQL,
  audit,
  hash,
  email,
  validate,
  transaction,
  fail,
  passwordPair,
  samePassword,
  revoke,
  identity,
} from "../../common/auth.js";
import {
  authenticate,
  establish,
  nonce,
  destroy,
  limit,
  lockActor,
} from "../../middleware/access.js";
import { pool } from "../../config/database.js";
import { consume, createAccount, requestLink } from "./accounts.js";
export const auth = Router();
const linkLimit = limit(12);
const invalid = () =>
  fail(
    401,
    "INVALID_LOGIN",
    "Unable to sign in. Check your credentials and account verification.",
  );
let dummy;
auth.get("/csrf", (req, res) => {
  req.session.csrf ??= nonce();
  res.json({ data: { csrf: req.session.csrf } });
});
auth.post("/register", limit(10), (req, res) => createAccount(req, res, false));
auth.post("/verify-email", linkLimit, consume(false));
auth.post("/resend-verification", linkLimit, requestLink(false));
auth.post("/forgot-password", linkLimit, requestLink(true));
auth.post("/reset-password", linkLimit, consume(true));
auth.post("/login", limit(10), async (req, res) => {
  const input = validate(
    z.strictObject({ email, password: z.string().min(1).max(128) }),
    req.body,
  );
  dummy ??= hash(randomBytes(32).toString("hex"));
  const row = (
    await pool.query("SELECT id,password_hash FROM users WHERE email=$1", [
      input.email,
    ])
  ).rows[0];
  const matches = await argon2.verify(
    row?.password_hash ?? (await dummy),
    input.password,
  );
  if (!row || !matches) invalid();
  const user = await transaction(async (db) => {
    const updated = await db.query(
      "UPDATE users SET last_login_at=now(),updated_at=now() WHERE id=$1 AND password_hash=$2 AND status='ACTIVE' AND verified_at IS NOT NULL RETURNING id",
      [row.id, row.password_hash],
    );
    if (!updated.rowCount) invalid();
    await audit(db, "login", row.id, row.id);
    return (await db.query(accountSQL + " WHERE u.id=$1", [row.id])).rows[0];
  });
  await establish(req, user);
  res.json({ data: identity(user) });
});
auth.get("/me", authenticate, (req, res) =>
  res.json({ data: identity(req.user) }),
);
auth.post("/logout", async (req, res) => {
  const id = req.session.uid;
  await destroy(req, res);
  if (id) await audit(pool, "logout", id, id);
  res.json({ data: { message: "Signed out." } });
});
auth.post("/change-password", limit(10), authenticate, async (req, res) => {
  const input = validate(
    z
      .strictObject({
        currentPassword: z.string().min(1).max(128),
        ...passwordPair,
      })
      .refine(samePassword),
    req.body,
  );
  const user = await transaction(async (db) => {
    await lockActor(db, req);
    const id = req.user.id;
    const current = (
      await db.query("SELECT password_hash FROM users WHERE id=$1", [id])
    ).rows[0];
    if (
      !(await argon2.verify(current.password_hash, input.currentPassword)) ||
      input.currentPassword === input.password
    )
      fail(
        400,
        "PASSWORD_CHANGE",
        "Check your current password and choose a different new password.",
      );
    await db.query(
      "UPDATE users SET password_hash=$2,must_change_password=false WHERE id=$1",
      [id, await hash(input.password)],
    );
    await revoke(db, id);
    await audit(db, "password.changed", id, id);
    return (await db.query(accountSQL + " WHERE u.id=$1", [id])).rows[0];
  });
  await establish(req, user);
  res.json({ data: identity(user) });
});
