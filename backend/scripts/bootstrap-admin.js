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
try {
  const data = z
    .object({ ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password })
    .parse(process.env);
  const encoded = await hash(data.ADMIN_PASSWORD);
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(704202)");
    if ((await db.query("SELECT 1 FROM users WHERE role='ADMIN'")).rowCount)
      throw Error();
    const result = await db.query(
      "INSERT INTO users(full_name,email,password_hash,role,status,verified_at) VALUES($1,$2,$3,'ADMIN','ACTIVE',now()) RETURNING id",
      [data.ADMIN_NAME, data.ADMIN_EMAIL, encoded],
    );
    await audit(db, "admin.bootstrap", result.rows[0].id);
  });
  console.log("Initial administrator created.");
} catch {
  console.error(
    "No administrator created. Check protected inputs, existing administrator, email uniqueness and schema.",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
