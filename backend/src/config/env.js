import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  APP_ORIGIN: z
    .url()
    .refine(
      (value) => new URL(value).origin === value && /^https?:/.test(value),
    )
    .default("http://localhost:5173"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .default("info"),
  DATABASE_URL: z.string().trim().default(""),
});
const result = schema.safeParse(process.env);
if (!result.success) {
  console.error(
    "Invalid configuration fields",
    result.error.issues.map((issue) => issue.path.join(".")),
  );
  process.exit(1);
}
export const env = result.data;
