import { communication } from "../modules/communication/routes.js";
import { assessments } from "../modules/exams/routes.js";
import { assignments } from "../modules/assignments/routes.js";
import { library } from "../modules/library/routes.js";
import { learning } from "../modules/learning/routes.js";
import { payments } from "../modules/payments/routes.js";
import { academic, catalogue } from "../modules/courses/read.js";
import { manage } from "../modules/courses/manage.js";
import { auth } from "../modules/auth/routes.js";
import { users } from "../modules/users/routes.js";
import {
  authenticate,
  changed,
  csrf,
  sessions,
  limit,
} from "../middleware/access.js";
import { Router } from "express";
import { pool } from "../config/database.js";
import { awards, verify } from "../modules/completion/routes.js";
export const routes = Router();
routes.get("/health/live", (req, res) =>
  res.json({ data: { status: "live" } }),
);
routes.get("/health/ready", async (req, res, next) => {
  if (!pool) return next({ status: 503 });
  try {
    await pool.query("SELECT 1");
  } catch {
    return next({ status: 503 });
  }
  res.json({ data: { status: "ready", database: "connected" } });
});

import { analytics } from "../modules/analytics/routes.js";
const protectedRoutes = Router();
protectedRoutes.use("/me/analytics", authenticate, changed, analytics);
routes.get("/public/verify-certificate", limit(40), verify);
protectedRoutes.use("/me/awards", authenticate, changed, awards);
routes.use("/public", catalogue);
protectedRoutes.use("/me/communication", authenticate, changed, communication);
protectedRoutes.use(
  authenticate,
  changed,
  assessments,
  assignments,
  library,
  learning,
  payments,
  academic,
);
protectedRoutes.use("/admin", manage);
protectedRoutes.use(users);
const sessionStack = [limit(300), sessions, csrf];
routes.use("/auth", ...sessionStack, auth);
routes.use(["/me", "/admin", "/student", "/faculty"], ...sessionStack);
routes.use((req, res, next) =>
  /^\/(me|admin|student|faculty)(\/|$)/i.test(req.path)
    ? protectedRoutes(req, res, next)
    : next(),
);
