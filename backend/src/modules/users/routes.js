import { Router } from "express";
import { z } from "zod";
import {
  identity,
  audit,
  transaction,
  validate,
  name,
  phone,
  revoke,
  fail,
} from "../../common/auth.js";
import { own, lockActor, role, limit } from "../../middleware/access.js";
import { pool } from "../../config/database.js";
import { createAccount } from "../auth/accounts.js";
export const users = Router();
for (const key of ["ADMIN", "STUDENT", "FACULTY"]) {
  users.get("/" + key.toLowerCase() + "/dashboard", role(key), (req, res) =>
    res.json({ data: identity(req.user) }),
  );
}
users.get("/me/profile", (req, res) => {
  const u = req.user;
  own(req, u.id);
  res.json({
    data: {
      ...identity(u),
      phone: u.phone,
      qualification: u.qualification,
      specialization: u.specialization,
      experience: u.experience,
      biography: u.biography,
    },
  });
});
users.patch("/me/profile", async (req, res) => {
  const admin = req.user.role === "ADMIN";
  const input = validate(
    z.strictObject(admin ? { fullName: name } : { fullName: name, phone }),
    req.body,
  );
  const id = req.session.uid;
  own(req, id);
  await transaction(async (db) => {
    await lockActor(db, req);
    await db.query(
      "UPDATE users SET full_name=$2,updated_at=now() WHERE id=$1",
      [id, input.fullName],
    );
    if (!admin) {
      const table =
        req.user.role === "STUDENT" ? "student_profiles" : "faculty_profiles";
      await db.query(
        `UPDATE ${table} SET phone=$2,updated_at=now() WHERE user_id=$1`,
        [id, input.phone],
      );
    }
    await audit(db, "profile.updated", id, id);
  });
  res.json({ data: { message: "Profile updated." } });
});
users.use("/admin", role("ADMIN"));
users.post("/admin/faculty", limit(30), (req, res) =>
  createAccount(req, res, true),
);
for (const kind of ["faculty", "students"]) {
  users.get("/admin/" + kind, async (req, res) => {
    const rows = await pool.query(
      `SELECT u.id,u.full_name AS "fullName",u.email,u.status,u.role,f.specialization,coalesce(f.faculty_id,s.student_id) AS "accountId"
 FROM users u LEFT JOIN faculty_profiles f ON u.id=f.user_id LEFT JOIN student_profiles s ON u.id=s.user_id WHERE u.role=$1 ORDER BY u.created_at DESC`,
      [kind === "faculty" ? "FACULTY" : "STUDENT"],
    );
    res.json({ data: rows.rows });
  });
}
users.patch("/admin/users/:id/status", async (req, res) => {
  const id = validate(z.uuid(), req.params.id);
  const { status } = validate(
    z.strictObject({ status: z.enum(["ACTIVE", "INACTIVE"]) }),
    req.body,
  );
  await transaction(async (db) => {
    await lockActor(db, req);
    const result = await db.query(
      "UPDATE users SET status=$1,updated_at=now() WHERE id=$2 AND role IN ('STUDENT','FACULTY') AND verified_at IS NOT NULL AND status<>$1 RETURNING id",
      [status, id],
    );
    if (!result.rowCount)
      fail(
        409,
        "STATUS",
        "Only verified faculty or student accounts can change status.",
      );
    await revoke(db, id);
    await audit(db, "account." + status.toLowerCase(), id, req.user.id);
  });
  res.json({ data: { message: "Status updated and sessions revoked." } });
});
