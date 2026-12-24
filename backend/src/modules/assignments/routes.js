import { Router } from "express";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { role, limit } from "../../middleware/access.js";
import { limits } from "../learning/storage.js";
import {
  options,
  need,
  task,
  roster,
  participant,
  activity,
  row,
} from "./policy.js";
import {
  writable,
  save,
  change,
  finalize,
  draft,
  evaluate,
} from "./workflow.js";
import { references, upload, remove, download } from "./files.js";
import { listing, report, matches, batches, slice } from "./reports.js";

export const assignments = Router();
const json = (fn) => async (req, res) => res.json({ data: await fn(req) });
const throttle = limit(60);
for (const scope of ["admin", "faculty", "student"]) {
  const r = Router();
  assignments.use(
    "/" + scope + "/assignments",
    role(scope.toUpperCase()),
    (req, res, next) => {
      need(env.NODE_ENV === "development", "Development storage only.", 503);
      next();
    },
    r,
  );
  r.get("/", listing);
  if (scope !== "student") {
    r.get("/reports/:format", report);
    r.get(
      "/:id/submissions",
      json(async (req) => {
        const a = await task(pool, req);
        const rows = await roster(pool, req.user, a.id);
        return {
          ...slice(
            rows.filter((r) => matches(r, req.query)),
            req,
          ),
          batches: batches(rows),
        };
      }),
    );
    r.get(
      "/:id/submissions/:order",
      json(async (req) => {
        const a = await task(pool, req);
        return { a, ...(await participant(pool, req, a)) };
      }),
    );
  }
  r.get(
    "/:id",
    json(async (req) => {
      const a = await task(pool, req);
      const data = {
        a,
        files: await references(pool, a.id),
        limit: env.ASSIGNMENT_FILE_LIMIT,
        bytes: limits.material,
      };
      if (scope === "student") {
        const { entry, history } = await participant(pool, req, a);
        return {
          ...data,
          entry,
          history,
          canSubmit: Boolean(writable(a, entry)),
        };
      }
      data.events = await activity(req.user, a.id);
      if (scope === "faculty") {
        data.scope = await options(pool, req.user);
        data.editable =
          a.status === "DRAFT" &&
          !(await row(
            pool,
            "SELECT 1 FROM assignment_work WHERE assignment_id=$1 LIMIT 1",
            [a.id],
          ));
      }
      return data;
    }),
  );
  r.get("/:id/files/:file", download);
  if (scope === "admin") continue;
  r.put("/:id/files", throttle, json(upload));
  r.delete("/:id/files", json(remove));
  if (scope === "faculty") {
    r.post("/", json(save));
    r.patch("/:id", json(save));
    r.post("/:id/status", json(change));
    r.post("/:id/submissions/:order/evaluate", json(evaluate));
  } else {
    r.put("/:id/submission/draft", json(draft));
    r.post("/:id/submit", json(finalize));
  }
}
