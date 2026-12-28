import { runner } from "node-pg-migrate";
import pg from "pg";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const tables = [
  "reconciliation_log",
  "failed_attempts",
  "material_access",
  "course_awards",
  "award_templates",
  "certificates",
  "certificate_events",
  "completion_queue",
  "comm_files",
  "threads",
  "posts",
  "chat_reads",
  "thread_events",
  "post_reports",
  "tickets",
  "announcements",
  "announcement_reads",
  "notice_jobs",
  "notice_settings",
  "notices",
  "exam_questions",
  "assessments",
  "exam_attempts",
  "exam_events",
  "exam_grants",
  "assignments",
  "assignment_work",
  "assignment_files",
  "assignment_evaluations",
  "assignment_requests",
  "assignment_events",
  "library_categories",
  "library_books",
  "library_mappings",
  "library_files",
  "library_saved",
  "library_progress",
  "library_bookmarks",
  "library_events",
  "learning_items",
  "learning_files",
  "learning_events",
  "lecture_progress",
  "student_batch_changes",
  "course_coupons",
  "checkout_orders",
  "payments",
  "enrollments",
  "payment_documents",
  "payment_events",
  "payment_mail",
  "course_categories",
  "courses",
  "subjects",
  "modules",
  "topics",
  "batches",
  "faculty_assignments",
  "fee_configurations",
  "completion_criteria",
  "users",
  "student_profiles",
  "faculty_profiles",
  "audit_logs",
  "sessions",
  "email_verification_tokens",
  "password_reset_tokens",
];
let client;
try {
  if (process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED)
    throw Error();
  const direct = new URL(process.env.MIGRATION_DATABASE_URL);
  const fingerprint = createHash("sha256")
    .update(direct.hostname)
    .digest("hex");
  if (
    process.env.NODE_ENV !== "development" ||
    fingerprint !== process.env.DEV_ENDPOINT_SHA256 ||
    decodeURIComponent(direct.pathname.slice(1)) !==
      process.env.DEV_DATABASE_NAME ||
    decodeURIComponent(direct.username) === "skill_set_runtime" ||
    !direct.username ||
    !direct.password ||
    direct.pathname.length < 2 ||
    direct.hostname.includes("-pooler.") ||
    ![direct].every(
      (url) =>
        ["postgres:", "postgresql:"].includes(url.protocol) &&
        (!url.port || url.port === "5432"),
    )
  )
    throw Error();
  client = new pg.Client({
    host: direct.hostname,
    user: decodeURIComponent(direct.username),
    password: decodeURIComponent(direct.password),
    database: decodeURIComponent(direct.pathname.slice(1)),
    port: 5432,
    connectionTimeoutMillis: 12000,
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
  });
  await client.connect();
  const existing = async () =>
    (
      await client.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=ANY($1::text[])",
        [[...tables, "auth_migrations"]],
      )
    ).rows.map((row) => row.table_name);
  const before = await existing();
  console.log("Existing application table names", before);
  if (before.length && !before.includes("auth_migrations")) throw Error();
  if (process.env.STABILIZE_ONLY === "yes") {
    const { rows } = await client.query(
      "SELECT name FROM auth_migrations ORDER BY name",
    );
    if (
      before.length !== 65 ||
      rows.length !== 11 ||
      rows.at(-1).name !== "1806000000000_certificates"
    )
      throw Error();
  }
  if (process.env.CERT_ONLY === "yes") {
    const { rows } = await client.query(
      "SELECT name FROM auth_migrations ORDER BY name",
    );
    if (
      before.length !== 60 ||
      rows.length !== 10 ||
      rows.at(-1).name !== "1805000000000_notifications"
    )
      throw Error();
  }
  if (process.env.COMM_ONLY === "yes") {
    const { rows } = await client.query(
      "SELECT name FROM auth_migrations ORDER BY name",
    );
    if (
      before.length !== 48 ||
      rows.length !== 8 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
        "1799000000000_student_batches",
        "1800000000000_learning",
        "1801000000000_library",
        "1802000000000_assignments",
        "1803000000000_assessments",
      ].every((n, i) => rows[i].name.startsWith(n))
    )
      throw Error();
  }
  if (process.env.EXAMS_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 43 ||
      history.rows.length !== 7 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
        "1799000000000_student_batches",
        "1800000000000_learning",
        "1801000000000_library",
        "1802000000000_assignments",
      ].every((n, i) => history.rows[i].name.startsWith(n))
    )
      throw Error();
  }
  if (process.env.ASSIGNMENTS_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 37 ||
      history.rows.length !== 6 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
        "1799000000000_student_batches",
        "1800000000000_learning",
        "1801000000000_library",
      ].every((n, i) => history.rows[i].name.startsWith(n))
    )
      throw Error();
  }
  if (process.env.LIBRARY_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 29 ||
      history.rows.length !== 5 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
        "1799000000000_student_batches",
        "1800000000000_learning",
      ].every((n, i) => history.rows[i].name.startsWith(n))
    )
      throw Error();
  }
  if (process.env.CONTENT_ONLY === "yes") {
    const h = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 25 ||
      h.rows.length !== 4 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
        "1799000000000_student_batches",
      ].every((n, i) => h.rows[i].name.startsWith(n))
    )
      throw Error();
  }
  if (process.env.BATCH_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 24 ||
      history.rows.length !== 3 ||
      ![
        "1780000000000_auth",
        "1790000000000_academics",
        "1798000000000_payments",
      ].every((name, i) => history.rows[i].name.startsWith(name))
    )
      throw Error();
  }
  if (process.env.PHASE04_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations ORDER BY name",
    );
    if (
      before.length !== 17 ||
      history.rows.length !== 2 ||
      !history.rows[0].name.startsWith("1780000000000_auth") ||
      !history.rows[1].name.startsWith("1790000000000_academics")
    )
      throw Error();
  }
  if (process.env.PHASE03_ONLY === "yes") {
    const history = await client.query(
      "SELECT name FROM public.auth_migrations",
    );
    if (
      before.length !== 8 ||
      history.rows.length !== 1 ||
      !history.rows[0].name.startsWith("1780000000000_auth")
    )
      throw Error();
  }
  if (
    !(
      await client.query(
        "SELECT has_schema_privilege('public','CREATE') AS allowed",
      )
    ).rows[0].allowed
  )
    throw Error();
  await runner({
    dbClient: client,
    dir: fileURLToPath(new URL("../src/db/migrations/", import.meta.url)),
    schema: "public",
    migrationsTable: "auth_migrations",
    direction: "up",
    ...(process.env.STABILIZE_ONLY === "yes" ? { count: 1 } : {}),
    singleTransaction: true,
    checkOrder: true,
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    log: () => {},
  });
  const after = await existing();
  console.log("Application schema inventory", after);
  const history = await client.query(
    "SELECT count(*)::int AS count FROM public.auth_migrations",
  );
  console.log("Migration count", history.rows[0].count);
  if (after.length !== tables.length + 1 || !history.rows[0].count)
    throw Error();
} catch (e) {
  console.error(
    "Development migration stopped",
    /^[A-Z0-9_]{3,35}$/.test(e.code)
      ? e.code
      : "Confirm target, privileges and history",
  );
  process.exitCode = 1;
} finally {
  await client?.end();
}
