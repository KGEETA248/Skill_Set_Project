import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";
import { transaction } from "../../common/auth.js";
import { lockActor } from "../../middleware/access.js";
import {
  check,
  remote,
  recover,
  settle,
  validateValue,
  validateOrder,
} from "./gateway.js";
import { state, joins, logReview, noteFailure } from "./history.js";

export async function failed(db, o, p) {
  validateValue(o, p);
  check(
    /^pay_[a-zA-Z0-9]+$/.test(p.id) &&
      p.order_id === o.provider_id &&
      p.status === "failed" &&
      !p.captured,
  );
  await db.query(
    "INSERT INTO failed_attempts(payment_id,order_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    [p.id, o.id],
  );
}

export async function reconcile(order, req, expire = false) {
  const ctx = {
    actor: req?.user.id,
    source: expire ? "Worker" : req?.user.role || "Checkout",
  };
  const o = (
    await pool.query(`SELECT o.*,${state} previous ${joins} WHERE o.id=$1`, [
      order.id,
    ])
  ).rows[0];
  try {
    await recover(o, req);
    order.provider_id = o.provider_id;
    const r = await remote((s) => s.orders.fetch(o.provider_id));
    validateOrder(o, r);
    const { items, count } = await remote((s) =>
      s.orders.fetchPayments(o.provider_id),
    );
    check(Array.isArray(items) && items.length === Number(count));
    check(
      items.filter(
        (p) => p.captured || ["captured", "refunded"].includes(p.status),
      ).length <= 1,
    );
    const paid = items.find(
      (p) => p.captured || ["captured", "refunded"].includes(p.status),
    );
    const failures = items.filter((p) => p.status === "failed");
    if (failures.length)
      await transaction(async (db) => {
        if (req) await lockActor(db, req);
        for (const p of failures) await failed(db, o, p);
      });
    if (paid) {
      await settle(o, paid.id, null, ctx, { r, req });
      return true;
    }
    check(
      ["created", "attempted"].includes(r.status) &&
        Number(r.amount_paid) === 0 &&
        Number(r.amount_due) === Number(o.amount) &&
        Number(r.attempts) === items.length &&
        items.every((p) => p.status === "failed"),
      "Payment pending. Check again later.",
    );
    await transaction(async (db) => {
      if (req) await lockActor(db, req);
      await db.query("SELECT pg_advisory_xact_lock(704203)");
      const released =
        expire &&
        (await db.query(
          `UPDATE checkout_orders o SET released_at=now(),review_after=NULL WHERE id=$1 AND released_at IS NULL AND expires_at=$2 AND expires_at<=now() AND provider_id=$3 AND NOT EXISTS(SELECT FROM payments WHERE order_id=o.id) RETURNING id`,
          [o.id, o.expires_at, o.provider_id],
        ));
      await logReview(
        o,
        ctx,
        released?.rowCount
          ? "Released after provider check"
          : items.length
            ? "Failed attempts only"
            : "No attempts",
        db,
      );
    });
    return false;
  } catch (err) {
    await noteFailure(o, err, ctx);
    throw err;
  }
}

// Lease one due order per poll. Restart or uncertain responses leave a retryable row.
export function startExpiry() {
  if (
    !pool ||
    env.NODE_ENV !== "development" ||
    env.PAYMENT_MODE !== "test" ||
    !env.RESERVATION_MINUTES
  )
    return;
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const { rows } =
        await pool.query(`UPDATE checkout_orders SET review_after=now()+interval '15 minutes'
 WHERE id=(SELECT o.id FROM checkout_orders o WHERE released_at IS NULL AND expires_at<=now() AND review_after<=now()
 AND NOT EXISTS(SELECT FROM payments p WHERE p.order_id=o.id) ORDER BY review_after LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id`);
      if (rows.length) await reconcile(rows[0], null, true);
    } catch {
      console.warn("Reservation review pending. No forced release.");
    } finally {
      running = false;
    }
  }, 30000).unref();
}
