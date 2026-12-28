import { pool } from "../../config/database.js";
export const state = `CASE WHEN p.order_id IS NOT NULL AND e.order_id IS NULL THEN 'Captured awaiting enrollment'
 WHEN p.refunded>0 THEN 'Refund review' WHEN p.order_id IS NOT NULL THEN 'Enrolled'
 WHEN o.released_at IS NOT NULL THEN 'Released' WHEN o.expires_at<=now() THEN 'Expiry review'
 WHEN o.provider_id IS NULL THEN 'Unbound' ELSE 'Unverified' END`;
export const mode = `CASE WHEN EXISTS(SELECT 1 FROM audit_logs h WHERE h.target_id=o.user_id AND h.event='payment.test_order.'||o.id) THEN 'TEST' ELSE 'UNKNOWN' END`;
export const joins =
  "FROM checkout_orders o LEFT JOIN payments p ON p.order_id=o.id LEFT JOIN enrollments e ON e.order_id=o.id";
export async function logReview(o, context, outcome, db = pool) {
  await db.query(
    `INSERT INTO reconciliation_log(order_id,actor,source,previous,outcome,current_state,provider_id,payment_id,mode)
 SELECT o.id,$2,$3,$4,$5,${state},o.provider_id,p.payment_id,${mode} ${joins} WHERE o.id=$1`,
    [o.id, context.actor, context.source, o.previous || "Unverified", outcome],
  );
}
export async function noteFailure(o, err, context) {
  const labels = {
    CURRENCY_MISMATCH: "Currency mismatch",
    AMOUNT_MISMATCH: "Amount mismatch",
    REFERENCE_MISMATCH: "Payment reference mismatch",
  };
  const reason = Object.hasOwn(labels, err.code)
    ? labels[err.code]
    : err.code === "PAYMENT_CONFLICT"
      ? "Check references and capture status"
      : err.code === "RECONCILE"
        ? "Provider unavailable"
        : "Review required";
  await logReview(o, context, reason);
}
