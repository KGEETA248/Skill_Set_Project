import { webhook } from "./modules/payments/routes.js";
import { randomUUID } from "node:crypto";
import express from "express";
import helmet from "helmet";
import { logger } from "./common/logger.js";
import { routes } from "./routes/index.js";
import { errorHandler } from "./middleware/errorHandler.js";
export const app = express();
app.use(helmet());
app.use((req, res, next) => {
  req.id = randomUUID();
  res.set({ "X-Request-Id": req.id, "Cache-Control": "no-store" });
  const start = Date.now();
  res.on("finish", () =>
    logger[res.statusCode >= 500 ? "error" : "info"](
      {
        requestId: req.id,
        method: req.method,
        route: req.route?.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      },
      "Request finished",
    ),
  );
  next();
});
app.post(
  "/api/v1/webhooks/razorpay",
  express.raw({ type: "application/json", limit: "256kb", inflate: false }),
  webhook,
);
app.use(express.json({ limit: "100kb" }));
app.use("/api/v1", routes);
app.use((req, res, next) => next({ status: 404 }));
app.use(errorHandler);
