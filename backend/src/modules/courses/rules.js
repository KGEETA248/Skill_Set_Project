import { z } from "zod";
import { fail } from "../../common/auth.js";
export function check(condition, message) {
  if (!condition) fail(409, "ACADEMIC_CONFLICT", message);
}
export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    fail(
      400,
      "ACADEMIC_INPUT",
      "Check " +
        (issue.path.join(".") || "submitted fields") +
        ". " +
        (issue.code === "unrecognized_keys"
          ? "Unexpected field."
          : issue.message),
    );
  }
  return result.data;
}
const id = z.uuid();
export const uuid = (value) => parse(id, value);
const text = z.string().trim().min(1).max(200),
  description = z.string().trim().min(1).max(10000),
  slug = text.regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers and single hyphens.",
  );
const count = z.int().min(0).max(2147483647),
  positive = count.min(1);
const money = count.max(999999999999);
const part = { name: text, description, position: positive };
const currencies = new Set(Intl.supportedValuesOf("currency"));
export const validCurrency = (code) => currencies.has(code);
export const schemas = {
  categories: z.strictObject({
    name: text,
    slug,
    description,
    status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]),
  }),
  courses: z
    .strictObject({
      title: text,
      slug,
      category_id: id,
      summary: description.max(500),
      description,
      objectives: description,
      eligibility: description,
      prerequisites: description,
      weeks: positive,
      access_days: positive,
      thumbnail: z.enum([
        "frontend",
        "java",
        "mern",
        "python",
        "sql",
        "testing",
      ]),
      featured: z.boolean(),
      currency: z.string().refine(validCurrency, "Choose an ISO currency."),
      fee: money.min(1),
      discount: money,
      lessons: count,
      assignments: count,
      exams: count,
      passing: count.max(100),
    })
    .refine((x) => x.fee > x.discount, {
      message: "Discount must be lower than the fee.",
      path: ["discount"],
    }),
  subjects: z.strictObject({ ...part, code: text }),
  modules: z.strictObject(part),
  topics: z.strictObject(part),
  batches: z
    .strictObject({
      name: text,
      description,
      course_id: id,
      starts: z.iso.date(),
      ends: z.iso.date(),
      capacity: positive,
      status: z.enum(["UPCOMING", "ACTIVE", "COMPLETED", "CANCELLED"]),
    })
    .refine((v) => v.starts <= v.ends, {
      message: "End date cannot precede the start.",
      path: ["ends"],
    }),
  faculty: z.strictObject({
    qualification: text,
    experience: count.max(100),
    specialization: text,
    biography: z.string().trim().max(2000),
  }),
  allocation: z.strictObject({
    course_id: id,
    subject_id: id.nullable(),
    batch_id: id.nullable(),
    public_profile: z.boolean(),
  }),
};
