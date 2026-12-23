# Razorpay Test Mode API

Prefix /api/v1. Authenticated endpoints require a current verified session and completed password change. POST requests from the app use the existing same-origin JSON and X-CSRF-Token flow. Responses wrap results in data except downloads and webhooks. Money is integer INR paise, with PostgreSQL bigint values returned as decimal strings in history.

| Method and path | Scope and contract |
| --- | --- |
| POST /student/checkout/quote | Student sends slug and optional coupon. Returns title, fee, discount, saving, amount, currency, coupon and available batch. No reservation. |
| POST /student/checkout | Same plus numeric expected total for stale-price detection. Server recomputes price and reserves capacity. Returns public test key, order_id, amount and currency or paid=true after reconciliation. |
| POST /student/payments/verify | Student submits razorpay_order_id, razorpay_payment_id and razorpay_signature. Owner check, HMAC using stored order and authoritative capture precede paid=true. |
| POST /student/payments/reconcile | Student sends local order id as id. Reads provider records using server credentials. Returns paid boolean or conflict. No client payment assertion accepted. |
| GET /student/payments | Owned orders including outstanding reservations, verified payment, refunds, validity and document kinds. My Courses uses enrolled rows. |
| GET /student/payments/:id/:kind | Owned local order UUID and invoice or receipt. Plain text attachment. |
| GET /admin/payments | Admin only. Development ledger including student identity. |
| POST /webhooks/razorpay | Raw JSON, X-Razorpay-Signature and x-razorpay-event-id. No browser session. Returns 204 on durable handling, duplicate or irrelevant events. |

Invalid input or signature returns 400, session expiry 401, forbidden role or CSRF 403, inaccessible documents 404, conflicts or pending capture 409, throttling 429 and missing configuration or uncertain provider response 503. Reconcile before retrying. Never create a replacement for an ambiguous order.

Use [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/). For later Test Mode delivery configure a separately approved HTTPS endpoint with a distinct backend webhook secret and subscribe to payment.captured, order.paid, payment.refunded, refund.created, refund.processed and refund.failed. No tunnel configured.

## SKS-BUG-004

Admin GET /admin/academics includes studentsBySeat and batch counts. GET /admin/batches and its detail route also return allocated, reserved, available and eligible. POST /admin/student-batches accepts order and batch UUIDs plus integer revision. Use zero for the first allocation and the current revision for a transfer. Admin session and CSRF are required. A 409 indicates stale or ineligible changes. Reload before retrying. GET /student/payments includes batch as null until assignment, then name, starts, ends and status.
