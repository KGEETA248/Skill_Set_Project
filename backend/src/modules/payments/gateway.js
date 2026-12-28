import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";
import { pool } from "../../config/database.js";
import { transaction, fail, audit } from "../../common/auth.js";
import { lockActor } from "../../middleware/access.js";
import { confirmation } from "../../integrations/email/send.js";

import { state, joins, logReview } from "./history.js";
let client;
export function gateway() {
  if (
    env.NODE_ENV !== "development" ||
    env.PAYMENT_PROVIDER !== "razorpay" ||
    env.PAYMENT_MODE !== "test" ||
    !/^rzp_test_[a-zA-Z0-9]+$/.test(env.RAZORPAY_KEY_ID) ||
    !env.RAZORPAY_KEY_SECRET?.trim()
  )
    fail(503, "TEST_ONLY", "Configure Razorpay Test Mode in Development.");
  return (client ??= new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  }));
}
export function signed(data, signature, secret) {
  if (!secret?.trim())
    fail(503, "HOOK_DISABLED", "Webhook delivery is disabled.");
  if (
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(
      createHmac("sha256", secret).update(data).digest(),
      Buffer.from(signature, "hex"),
    )
  )
    fail(400, "SIGNATURE", "Invalid payment signature.");
}
export async function remote(work) {
  const sdk = gateway();
  let timer;
  try {
    return await Promise.race([
      work(sdk),
      new Promise((_, reject) => {
        timer = setTimeout(reject, 8000);
      }),
    ]);
  } catch {
    fail(
      503,
      "RECONCILE",
      "Provider response uncertain. Check Payment History before retrying.",
    );
  } finally {
    clearTimeout(timer);
  }
}
export function check(
  ok,
  message = "Payment details do not match. Contact support.",
) {
  if (!ok) fail(409, "PAYMENT_CONFLICT", message);
}
export function validateValue(o, entity) {
  if (entity?.currency !== o.currency)
    fail(409, "CURRENCY_MISMATCH", "Payment currency mismatch.");
  if (Number(entity.amount) !== Number(o.amount))
    fail(409, "AMOUNT_MISMATCH", "Payment amount mismatch.");
}
export function validateOrder(o, r) {
  validateValue(o, r);
  check(!o.provider_id || o.provider_id === r.id);
  check(
    r &&
      /^order_[a-zA-Z0-9]+$/.test(r.id) &&
      r.receipt === o.id &&
      !r.partial_payment,
  );
}
export async function bind(o, r, req) {
  validateOrder(o, r);
  await transaction(async (db) => {
    if (req) await lockActor(db, req);
    check(
      (
        await db.query(
          "UPDATE checkout_orders SET provider_id=$1 WHERE id=$2 AND (provider_id IS NULL OR provider_id=$1)",
          [r.id, o.id],
        )
      ).rowCount,
    );
  });
  o.provider_id = r.id;
}
export async function recover(o, req) {
  if (o.provider_id) return;
  const result = await remote((s) => s.orders.all({ receipt: o.id }));
  const matches = result.items.filter((r) => r.receipt === o.id);
  check(
    matches.length === 1,
    "Order awaiting reconciliation. Check again later or contact support.",
  );
  await bind(o, matches[0], req);
}

// Refresh from the test account even for signed events. A stale notification
// cannot downgrade the cumulative refund or issue another entitlement.
export async function settle(
  o,
  id,
  event,
  ctx = {
    source: event ? "Webhook" : "Checkout",
    actor: event ? null : o.user_id,
  },
  verified = {},
) {
  const r = verified.r ?? (await remote((s) => s.orders.fetch(o.provider_id)));
  validateOrder(o, r);
  check(
    r.status === "paid" &&
      Number(r.amount_paid) === Number(o.amount) &&
      Number(r.amount_due) === 0,
  );
  const p = verified.p ?? (await remote((s) => s.payments.fetch(id)));
  validateValue(o, p);
  check(
    p.id === id && p.order_id === o.provider_id && p.method !== "emi" && !p.emi,
  );
  check(
    p.captured === true && ["captured", "refunded"].includes(p.status),
    "Capture pending. Check Payment History before retrying.",
  );
  const refunded = Number(p.amount_refunded);
  check(
    Number.isSafeInteger(refunded) &&
      refunded >= 0 &&
      refunded <= Number(o.amount),
  );
  if (event?.kind === "refund.processed") check(refunded >= event.amount);
  await transaction(async (db) => {
    if (verified.req) await lockActor(db, verified.req);
    await db.query("SELECT pg_advisory_xact_lock(704203)");
    const seat = (
      await db.query(
        `SELECT o.*,${state} previous ${joins} WHERE o.id=$1 FOR UPDATE OF o`,
        [o.id],
      )
    ).rows[0];
    check(seat.provider_id === p.order_id);

    if (event) {
      const inserted = await db.query(
        "INSERT INTO payment_events(event_id,kind,order_id,payment_id,refund_id,refunded) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
        [event.id, event.kind, o.id, id, event.refund, refunded],
      );
      if (!inserted.rowCount) return;
    }
    const prior = (
      await db.query("SELECT * FROM payments WHERE order_id=$1", [o.id])
    ).rows[0];
    if (prior) {
      if (prior.payment_id !== id)
        fail(409, "REFERENCE_MISMATCH", "Payment reference mismatch.");
      if (refunded > Number(prior.refunded)) {
        await db.query("UPDATE payments SET refunded=$1 WHERE order_id=$2", [
          refunded,
          o.id,
        ]);
        await audit(db, "payment.refund_review", o.user_id);
      }
      await logReview(seat, ctx, "Capture rechecked", db);
      return;
    }
    await db.query(
      "INSERT INTO payments(order_id,payment_id,refunded) VALUES($1,$2,$3)",
      [o.id, id, refunded],
    );
    let canEnroll = !seat.released_at;
    if (!canEnroll && !refunded) {
      // A late capture can only reclaim its original seat within capacity.
      canEnroll = !!(
        await db.query(
          `UPDATE checkout_orders SET released_at=NULL WHERE id=$1 AND EXISTS(
 SELECT FROM batches b WHERE b.id=$2 AND b.course_id=$3 AND b.status IN ('UPCOMING','ACTIVE') AND b.ends>=current_date
 AND b.capacity>(SELECT count(*) FROM checkout_orders WHERE batch_id=b.id AND released_at IS NULL))`,
          [o.id, seat.batch_id, o.course_id],
        )
      ).rowCount;
    }
    if (canEnroll)
      await db.query(
        "INSERT INTO enrollments(order_id,valid_until) VALUES($1,now()+make_interval(days=>$2::int))",
        [o.id, o.access_days],
      );
    await db.query(
      "INSERT INTO payment_documents(order_id,kind) VALUES($1,'invoice'),($1,'receipt')",
      [o.id],
    );
    if (canEnroll)
      await db.query("INSERT INTO payment_mail(order_id) VALUES($1)", [o.id]);
    await audit(db, "payment.test_captured", o.user_id);
    // Binding the test-only gateway event to this order keeps analytics independent of future mode changes.
    await audit(db, "payment.test_order." + o.id, o.user_id);
    await logReview(
      seat,
      ctx,
      canEnroll
        ? "Capture verified"
        : "Late capture requires allocation review",
      db,
    );
    if (refunded) await audit(db, "payment.refund_review", o.user_id);
  });
  void deliver();
}
async function deliver() {
  try {
    const job = (
      await pool.query(`WITH claim AS (
 UPDATE payment_mail SET retry_at=now()+interval '5 minutes',attempts=attempts+1
 WHERE order_id=(SELECT order_id FROM payment_mail WHERE sent_at IS NULL AND retry_at<=now() AND attempts<6 ORDER BY retry_at LIMIT 1 FOR UPDATE SKIP LOCKED)
 RETURNING order_id)
 SELECT claim.order_id,u.email,o.title,o.amount,p.payment_id FROM claim JOIN payments p USING(order_id)
 JOIN checkout_orders o ON o.id=claim.order_id JOIN users u ON u.id=o.user_id`)
    ).rows[0];
    if (!job) return;
    await confirmation(job);
    await pool.query(
      "UPDATE payment_mail SET sent_at=now() WHERE order_id=$1",
      [job.order_id],
    );
  } catch {
    console.warn("Payment email queue unavailable or delivery pending.");
  }
}
if (env.NODE_ENV === "development" && env.PAYMENT_MODE === "test" && pool)
  setInterval(deliver, 60000).unref();
