# Phase 13 · Integration and stabilization review

**NOT READY — ADDITIONAL FIXES REQUIRED** · Development · 24 December 2026

## Phase 13.1 · 25 December

See [database security and release blockers](phase-13-1-report.md) for the latest status. The runtime now requires a restricted pooled credential in backend/.env.runtime. Legacy setup commands using backend/.env are superseded. Automatic expiry remains disabled. The Test webhook and manual acceptance remain pending.

## Baseline and scope

Previous head 378d4b7. Local checkpoint 661bd5abad1bb946f40aa9d0938b400bb6d39c09 on phase/12-dashboards-analytics-reports captured six modified and twelve new files. No staged paths initially. New branch phase/13-integration-stabilization started clean. The checkpoint records implementation only. Phase 13 remains uncommitted. No push, deployment, public tunnel, Live Mode, credential replacement or Phase 14.

[Initial audit](../audits/full-project-audit.md) and [provisional coverage](../audits/requirements-coverage.md) map the available evidence. The approved FRD, PRD and traceability matrix remain required for full reconciliation. No claim of complete coverage. Public contact and enquiry remain local validation prototypes. Final legal wording, retention and routing need business approval.

## Issue accounting

[Register](../bugs/bug-register.md) tracks 12 issues including four historical fixes, four named payment gaps and four newly logged findings. Critical 0, High 8, Medium 4, Low 0. Nine fixes await manual verification including the four historical ones. Two further payment changes have external gates. SKS-PAY-001 is blocked on the secret and approved delivery. SKS-PAY-002 is implemented and disabled by user decision. SKS-BUG-007 grants are in place. Development runtime authentication passed on 28 December. The user walkthrough remains pending. No new functional fixes verified.

## Financial and academic changes

* Admin → Payments adds paged orders, failed attempt counts, provider reconciliation, reviewer and status history, fixed INR coupon creation, enabled state, dates, optional claim cap, search and redemption history. Codes remain unique per course. Minimum payable ₹1, one coupon and existing fee snapshots preserved. Limits include active holds. Existing provider orders remain bound to their original terms. There is no provider order cancellation or repricing. A changed offer can require support for an existing unpaid order.
* Student refresh, checkout and signed callbacks recheck provider state. Amount, currency, order receipt, IDs and full capture are checked. Failed attempts and reconciliation outcomes are separate from revenue. Historical UNKNOWN remains unclassified. No automated refunds. See [Test Mode and webhook steps](../security/security-audit.md). Delivery remains unverified. No payment initiated.
* RESERVATION_MINUTES is unset. Future choices include 30 or 60 minutes only with approval. Worker leases due rows in PostgreSQL and validates a complete unpaid provider response before release. Uncertainty leaves the hold intact. Expiry excludes paid reservations and shares capacity serialization with checkout and Admin moves. A released seat can be reclaimed under capacity. Unallocatable late captures keep payment evidence and require Admin review without enrollment. The provider can accept an old checkout after local release. Review coupon exposure and exception handling before enabling. No silent repair, automatic refund or change to access policy.
* Approved future reminder lead times are 24 h and 1 h for assignments, 24 h and 30 min for exams, 24 h for revised submissions and 7 d and 1 d for access. Scheduling persists future triggers only. Delivery rechecks scope, deadline and preferences. Pending jobs can survive restart. A trigger never seeded before downtime is skipped to avoid historical floods. No bulk mail initiated.
* New reports cover recorded failures, reconciliation and successful material responses. Earlier history is unavailable. Material counts include repeat access, with successful full or initial-range responses recorded on finish. No reconstruction. Existing role filters, date windows, CSV cap and privacy boundaries apply.

## Evidence and limitations

* [Database report](../database/database-integrity-report.md) records the authorized additive Development migration from 11 to 12, integrity checks, permissions and recovery. No matching anomalies in 15 initial aggregate checks. The old owner could truncate all 68 base tables. The new runtime role has zero such privileges. The live restricted login passed P13-063.
* [Security review](../security/security-audit.md) covers identity, paid access, roles, files and scanning. Production secrets, backups, HTTPS, worker operations, private storage, scanning and delivery need review. No external dependency assurance or authenticated access certification.
* [Performance](../performance/optimization-report.md) records the Admin controls split and pagination. Main chunk 478.74 kB, 151.10 kB gzip. No measured response-time claim. Mobile, keyboard and UI acceptance pending.
* ESLint exited 0. Vite 7.3.8 built 2,360 modules, exit 0. Syntax checks covered 63 backend JS files. Application import confirmed Development and Test configuration. Existing dependencies sufficed. PostgreSQL PREPARE completed 58 report variants and 62 additional statements with zero errors. EXPLAIN did not execute report workload. Git whitespace check clean. Credential patterns checked before and after checkpoint staging. These checks cannot prove runtime correctness.
* [Master inventory](../testing/master-test-inventory.md), [65 cases and 11 journeys](../testing/phase-13.md), [results](../testing/manual-test-results.md) and [regression plan](../testing/regression-report.md). Six direct technical passes, zero current failures, ten blocked, 49 not tested. Existing P09-001 evidence carried separately. User postponed interactive walkthrough. No automated suites. No authenticated journey completed.

## Follow-up · 25 December 2026

SKS-BUG-008 moves session checks into payment write transactions. P13-065 covers revocation while the provider request is pending. The [grant plan](../../backend/scripts/runtime-grants.sql) and [read-only permission query](../../backend/scripts/runtime-permissions.sql) support SKS-BUG-007. The original pooled login failed the privilege check again. The plan covers all 67 application tables and two views and excludes migration history.

## Changed files

- backend/.env.example
- backend/scripts/migrate.js
- backend/src/config/env.js
- backend/src/modules/analytics/catalog.js
- backend/src/modules/analytics/facts.js
- backend/src/modules/analytics/routes.js
- backend/src/modules/communication/recipients.js
- backend/src/modules/communication/worker.js
- backend/src/modules/courses/manage.js
- backend/src/modules/courses/read.js
- backend/src/modules/learning/routes.js
- backend/src/modules/payments/gateway.js
- backend/src/modules/payments/routes.js
- backend/src/server.js
- frontend/src/features/analytics/Reports.jsx
- frontend/src/features/payments/Payments.jsx
- backend/src/db/migrations/1807000000000_stabilization.js
- backend/src/modules/payments/controls.js
- backend/src/modules/payments/history.js
- backend/src/modules/payments/review.js
- frontend/src/features/payments/Controls.jsx

Documentation includes ReadMe.md, this report and every linked Phase 13 audit, inventory, security, performance, database, testing, register and [deployment checklist](../deployment/production-readiness-checklist.md). Resolve grants, provider delivery, traceability, operational decisions and manual acceptance before release review.
