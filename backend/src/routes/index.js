import { Router } from "express";
import { pool } from "../config/database.js";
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
