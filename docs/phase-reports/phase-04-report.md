# Phase 04 · Razorpay and enrollment

Implemented for Development. Manual acceptance pending.

## Baseline and settings

Phase 03 provided verified role sessions, CSRF, versioned course fees, single fixed discounts, publication rules, batches and Nodemailer. No previous payment SDK, tables, enrollment service or Phase 04 report was found. Phase 03 checkpoint e67e951 is local. Phase 04 changes remain uncommitted on phase/04-payments. No push. backend/.env remains ignored and unchanged.

Redacted checks confirmed Development, Razorpay provider, test mode, test key format, nonempty key secret and SMTP credential presence. Provider authentication and actual delivery remain unverified. RAZORPAY_WEBHOOK_SECRET is missing or blank. Public HTTPS delivery pending. No tunnel created. Live keys are refused. No credentials belong in React except the public test key returned for checkout.

## Data and behavior

Verified pooled and direct targets against the non-primary, non-default Skill_Set Development endpoint. Applied only 1798000000000_payments.js. History advanced from two to three, inventory from 17 to 24. Pooled SELECT, INSERT and UPDATE privileges confirmed for all seven additions. No seed, reset or production change.

- course_coupons supports existing active unexpired fixed paise codes per course. No coupon editor or seed. Server applies the latest course discount then coupon, requiring at least INR 1.
- checkout_orders holds a unique student/course snapshot and reserved batch. The academic transaction lock coordinates concurrent checkout and batch edits. Earliest eligible open batch wins. Provider calls follow commit. The local UUID is the provider receipt for recovery. Reopening an unpaid order reuses it after checking prior attempts.
- Standard Checkout offers Netbanking only for this Test Mode implementation. No EMI, installments, partial payment or local card entry. The callback verifies ownership and HMAC against the stored order. Signed raw webhook events and authenticated reconciliation also fetch authoritative payment data with the test account.
- Confirmed full capture under the order lock writes payments, enrollments, payment_documents, payment_mail and audit history atomically. Access runs from confirmation for the snapshotted course days. Reservation is separate from Admin batch assignment. My Courses shows course access and expiry. Student history and text downloads are owner scoped. Admin sees test records separately from revenue. Faculty has no financial endpoint.
- payment_events deduplicates webhook IDs. Unique payment and order references protect against separate callbacks for the same capture. Cumulative refund totals only increase. Processed refunds require review and leave access unchanged. No outbound refunds.

## Changed files

- backend/.env.example, backend/package.json, package-lock.json, backend/scripts/migrate.js
- backend/src/db/migrations/1798000000000_payments.js
- backend/src/app.js, backend/src/config/env.js, backend/src/routes/index.js
- backend/src/modules/payments/gateway.js and routes.js, backend/src/modules/courses/manage.js, backend/src/integrations/email/send.js
- frontend/src/app/router.jsx, frontend/src/layouts/Dashboard.jsx, frontend/src/features/payments/Payments.jsx, frontend/src/features/courses/Courses.jsx, frontend/src/features/public/Support.jsx and data.js
- This report, [API contract](../api/phase-04.md) and [manual walkthrough](../testing/phase-04.md)

## Limitations and acceptance

ESLint reported no issues, the frontend built and Git whitespace checks were clean. No automated or browser tests, payment attempts or provider credential probes were executed. No runtime success claimed.

Reservations have no automatic expiry or release UI. Failed or cancelled attempts remain unconfirmed and can reuse the same order. If no unique provider match exists, or pricing, coupon or availability becomes incompatible, the reservation can block capacity until reviewed and explicitly released. No repeat purchase after expiry. Reconciliation is on demand or via webhook. Eligibility uses active verified Student status and published course availability. Textual prerequisites are informational. Notifications retry through the running backend up to six attempts, with possible redelivery after interrupted SMTP acknowledgment. Documents are Test Mode records only. Live tax policy and learning content remain outside scope.

Accept only after the linked manual walkthrough confirms exact totals, no access for failed or authorized-only attempts, one entitlement and document pair per capture, capacity and duplicate protection, ownership restrictions, accurate Admin history and email delivery. Webhook delivery and refund replay need separate verification once configured. Await explicit approval before Phase 05.

## SKS-BUG-004 · Admin student batch allocation

The earlier allocation controls were Faculty only. My Courses always showed a pending message. The new Admin Batches queue and detail roster use verified payments and active enrollments. My Courses reads actual assignments. See [manual acceptance checks](../testing/phase-04.md#sks-bug-004--student-batch-allocation).

Applied only 1799000000000_student_batches.js to verified Development. Migration history advanced from three to four. No backfill, payment changes or automatic student assignments. Each checkout order remains one seat. Revision one converts reserved to allocated. Transfers move that seat and append an actor, previous seat, destination and timestamp in student_batch_changes. The shared academic transaction lock, row locks, revision check and composite course/batch foreign key protect concurrent updates. Existing payment verification and course expiry are unchanged.

Eligibility follows checkout batch rules (active or upcoming, end date today or later). As a precaution any recorded refund, including a partial refund, blocks new assignments and moves pending review. Existing access and roster history remain intact. Expiry does not automatically release a seat.

Changed backend/scripts/migrate.js, the new migration, backend/src/modules/courses/read.js, backend/src/modules/payments/routes.js, frontend/src/features/admin/Academic.jsx, new StudentSeats.jsx, frontend/src/features/payments/Payments.jsx and the Phase 04 API, testing and report files. No commit, push or Phase 05 work.

Verification for SKS-BUG-004: ESLint and production build both exited 0. Git whitespace review was clean. A read-only Development count found one eligible Java Full Stack enrollment pending allocation. No automated or browser tests were run. Allocation, reassignment and concurrent seat behavior await manual confirmation.
