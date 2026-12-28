import { pool } from "../src/config/database.js";
if (!pool) {
  console.error("Missing restricted DATABASE_URL in backend/.env.runtime.");
  process.exitCode = 1;
} else {
  try {
    const { rows } = await pool.query(
      "SELECT has_database_privilege(current_database(),'TEMP') AS temporary_allowed, count(*)::int AS tables,count(*) FILTER(WHERE has_table_privilege(oid,'TRUNCATE'))::int AS truncatable FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p')",
    );
    console.log("Runtime permission checks passed", rows[0]);
  } catch {
    console.error("Permission summary unavailable.");
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
