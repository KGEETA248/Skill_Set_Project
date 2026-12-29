import { z } from "zod";
const minutes = z.coerce.number().int().min(1).max(10080);
const offsets = (defaults) =>
  z
    .string()
    .default(defaults)
    .transform((v) => (v ? v.split(",") : []))
    .pipe(z.array(minutes).max(8));
const port = z.coerce.number().int().min(1).max(65535);
const schema = z.object({
  RESERVATION_MINUTES: minutes.optional(),
  ASSIGNMENT_REMINDER_MINUTES: offsets("1440,60"),
  RESUBMISSION_REMINDER_MINUTES: offsets("1440"),
  EXAM_REMINDER_MINUTES: offsets("1440,30"),
  ACCESS_REMINDER_MINUTES: offsets("10080,1440"),
  LEARNING_VIDEO_MB: z.coerce.number().int().min(1).max(2048).default(500),
  ASSIGNMENT_FILE_LIMIT: z.coerce.number().int().min(1).max(25).default(5),
  LEARNING_DOCUMENT_MB: z.coerce.number().int().min(1).max(100).default(20),
  LEARNING_WATCH_PERCENT: z.coerce.number().int().min(1).max(100).default(90),
  PAYMENT_PROVIDER: z.string().optional(),
  PAYMENT_MODE: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: port.default(5000),
  APP_ORIGIN: z
    .url()
    .refine((v) => /^https?:/.test(v) && new URL(v).origin === v)
    .default("http://localhost:5173"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .default("info"),
  DATABASE_URL: z.string().trim().default(""),
  SESSION_SECRET: z
    .union([z.literal(""), z.string().trim().min(32)])
    .default(""),
  SESSION_COOKIE_NAME: z
    .string()
    .regex(/^[a-zA-Z0-9_-]+$/)
    .default("skillset_session"),
  SESSION_MINUTES: minutes.default(60),
  VERIFY_MINUTES: minutes.default(1440),
  RESET_MINUTES: minutes.default(30),
  SMTP_HOST: z.string().trim().default(""),
  SMTP_PORT: port.default(465),
  SMTP_SECURE: z.enum(["true", "false"]).default("true"),
  SMTP_USER: z.union([z.literal(""), z.email()]).default(""),
  SMTP_PASSWORD: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .default(""),
});
if (process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED) {
  console.error(
    "Remove privileged database settings from the runtime environment.",
  );
  process.exit(1);
}
const previewOrigin =
  process.env.VERCEL_ENV === "preview" &&
  /^[a-z0-9-]+\.vercel\.app$/i.test(process.env.VERCEL_URL ?? "")
    ? "https://" + process.env.VERCEL_URL
    : undefined;
const parsed = schema.safeParse({
  ...process.env,
  APP_ORIGIN: previewOrigin ?? process.env.APP_ORIGIN,
});
if (!parsed.success) {
  console.error(
    "Invalid settings",
    parsed.error.issues.map((i) => i.path.join(".")),
  );
  process.exit(1);
}
export const env = parsed.data;
export const production = env.NODE_ENV === "production" || process.env.VERCEL_ENV === "preview";
if (
  (production &&
    (!env.SESSION_SECRET ||
      !env.APP_ORIGIN.startsWith("https://") ||
      !env.DATABASE_URL)) ||
  !!env.SMTP_USER !== !!env.SMTP_PASSWORD ||
  ((env.SMTP_USER || env.SMTP_HOST) &&
    (env.SMTP_HOST !== "smtp.gmail.com" ||
      env.SMTP_PORT !== 465 ||
      env.SMTP_SECURE !== "true"))
) {
  console.error("Check session, HTTPS origin, database and SMTP configuration");
  process.exit(1);
}
