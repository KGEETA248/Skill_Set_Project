import { AuthError, fail } from "../../common/auth.js";
import { validCurrency } from "./rules.js";

// One snapshot, including when called after a tentative curriculum archive.
export async function publicationReadiness(db, id) {
  const {
    rows: [row],
  } = await db.query(
    `
    SELECT k.status = 'ACTIVE' AS category,
           f.fee > f.discount AND f.discount >= 0 AS positive, f.currency,
           EXISTS (SELECT 1 FROM completion_criteria WHERE course_id=c.id) AS criteria,
           path.subject, path.has_module, path.topic
    FROM courses c
    JOIN course_categories k ON k.id=c.category_id
    LEFT JOIN LATERAL (
      SELECT fee, discount, currency FROM fee_configurations
      WHERE course_id=c.id ORDER BY version DESC LIMIT 1
    ) f ON true
    CROSS JOIN LATERAL (
      SELECT count(s.id)>0 AS subject, count(m.id)>0 AS has_module, count(t.id)>0 AS topic
      FROM subjects s
      LEFT JOIN modules m ON m.subject_id=s.id AND NOT m.archived
      LEFT JOIN topics t ON t.module_id=m.id AND NOT t.archived
      WHERE s.course_id=c.id AND NOT s.archived
    ) path
    WHERE c.id=$1`,
    [id],
  );
  if (!row) fail(404, "NOT_FOUND", "Course not found.");
  const priceProblems = [];
  if (!row.positive)
    priceProblems.push("Set a positive fee greater than the discount.");
  if (!validCurrency(row.currency))
    priceProblems.push("Choose a valid ISO currency.");
  const checks = [
    [
      "category",
      "Active category",
      row.category,
      "Activate the category or choose an active one.",
    ],
    [
      "price",
      "Valid course price and currency",
      !priceProblems.length,
      priceProblems.join(" "),
    ],
    [
      "criteria",
      "Configured completion criteria",
      row.criteria,
      "Save the course completion requirements.",
    ],
    ["subject", "Active subject", row.subject, "Add a subject to this course."],
    [
      "module",
      "Active module under an active subject",
      row.has_module,
      "Add a module to an active subject.",
    ],
    [
      "topic",
      "Active topic under an active module",
      row.topic,
      "Add a topic to a module under an active subject.",
    ],
  ].map(([key, label, passed, hint]) => ({
    key,
    label,
    passed,
    hint: passed ? null : hint,
  }));
  return { ready: checks.every((check) => check.passed), checks };
}

export async function publishable(db, id, archiving = false) {
  const { ready, checks } = await publicationReadiness(db, id);
  if (ready) return;
  const missing = checks.filter((check) => !check.passed);
  const prefix = archiving
    ? "Unpublish before archiving. This change would remove: "
    : "Missing publication requirements: ";
  const error = new AuthError(
    409,
    "ACADEMIC_CONFLICT",
    prefix + missing.map((check) => check.label).join(", ") + ".",
  );
  error.details = missing;
  throw error;
}
