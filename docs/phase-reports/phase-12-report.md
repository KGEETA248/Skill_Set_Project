# Phase 12 · Dashboards, analytics and reports

**Development implementation awaiting manual acceptance.**

## Checkpoint and scope

Reviewed the application structure, architecture, README, prior implementation and available QA reports, dashboard components, report routes, domain data, CSV patterns, indexes and dependencies. The standalone FRD, PRD and detailed traceability matrix remain unavailable. Mapping follows the Phase 12 brief. No complete approved coverage claim.

Checkpoint 378d4b73c28c736fe19d9b7a71a97e8780ad551c on phase/11-course-completion-certificates follows 937bb85b026281d3d7d7547d95a89ed868f9e1cf. Message `feat: checkpoint phase 11 completion and certificates`. Staged inventory reviewed, 24 files, no credential pattern matches. Prior manual testing remains pending. New work is uncommitted on `phase/12-dashboards-analytics-reports`. No push or Phase 13 work.

## Functionality

- Admin sees registered, verified and active accounts, curriculum and batch counts, current enrollment and completion totals, test issuances and operational queues. Reports cover orders, seat capacity and occupancy, course comparisons, objective Faculty activity, learning, reading activity, grades, communications, support, notifications, completions and certificates.
- Faculty see scoped learner activity and current teaching assignments, publications, grading workload, upcoming papers, unanswered questions, messages, notifications and completion. Shortcuts open existing management and grade workflows.
- Students see personal course and lecture progress, upcoming batches and deadlines, released results, reading, support, messages, alerts and valid test certificates. Links preserve the existing learning, payment documents and award workflows.
- A common report catalogue provides role-authorized filters, UTC periods, sorting, server paging, status distributions, trends and CSV exports. Existing detailed domain reports and eligibility checklists remain available. The existing CSV routines were tied to component-local page rows. Full filtered export uses the same defensive escaping rules on the server with fresh authorization.
- No new dependency. Native SVG, progress controls and table alternatives provide visual comparisons. The reporting UI is lazy-loaded.

## Interpretation

Current overview counts do not change with report filters. Enrollment dates use payment confirmation. Reservation and allocation are mutually exclusive. Current eligible recipient pairs and immutable versions are distinct. Only latest submitted, released marks count toward academic performance. The latest retake can be pending. Undefined rates display no data. Certificates count issued versions separately from earned enrollments and all carry Development context.

Only captured amounts in INR with explicit test evidence enter simulated totals. Gross is the amount after discounts. Subtract cumulative refunds once for net collections. No profit or recognized revenue claim. New verified test captures write a transaction-linked audit event in the existing transaction. Historical user-level events cannot identify an order reliably, so missing evidence remains UNKNOWN. Production totals are zero. No Live Mode processing or history rewrite.

## Verification

ESLint, backend syntax, configuration and imports passed. Development with Test Mode verified. Vite production build passed with a 477.37 kB main chunk and 11.69 kB lazy report chunk. PostgreSQL prepared 71 variants with no errors. EXPLAIN reviewed the enrollment query without running the workload. Existing permissions covered reporting reads and audit logging. No schema changes or migrations. Git whitespace and changed-file credential checks were performed.

Manual role, chart, filter, export, privacy and accuracy checks are pending. No automated suite, browser automation, payments or email sends were initiated.

## Manual review sequence

1. Run `npm.cmd run dev` from F:\Skill_Set_Project. Use [login](http://localhost:5173/login) with separate controlled accounts.
2. Compare [Admin dashboard](http://localhost:5173/admin/dashboard) and [Admin reports](http://localhost:5173/admin/reports) to existing user, payment, curriculum, capacity, communication and certificate records. Check UNKNOWN mode first.
3. Compare [Faculty dashboard](http://localhost:5173/faculty/dashboard) with [Faculty reports](http://localhost:5173/faculty/reports). Verify another batch and financial exports are denied.
4. Compare [Student dashboard](http://localhost:5173/student/dashboard) and [Student reports](http://localhost:5173/student/reports) with My Courses, Payment History, assessment results and My Certificates. Verify privacy with another controlled profile.
5. Follow all [75 manual cases](../testing/phase-12.md), including UTC edges, empty results, responsive controls and formula-safe exports.

## Limitations and carryover

Individual failed payment attempts, provider reconciliation outcomes, revoked enrollment history and material access events are unavailable. No historical conversion, historical roster reconstruction or subjective ranking. A learner without a recorded start on a closed paper is not proof of historical absence. Receipt availability, current certificate eligibility and detailed pending requirements remain in dedicated pages. Shared names in label filters can select multiple authorized entities. Test scale was one recorded capture and one enrollment. Large-dataset performance, rate limiting and concurrent exports require verification.

Outstanding items include Razorpay webhook setup, automatic reservation expiry, reconciliation, Admin coupon management, reminder timing, production storage, previous manual verification, malware checks, certificate PDF and QR verification and missing planning documents. The Phase 09–10 QA register had no confirmed defects at review, but only one baseline test had passed. No earlier issue was closed by this checkpoint.

## Files and references

- backend/src/modules/analytics/{facts,catalog,routes}.js, backend/src/routes/index.js and backend/src/modules/payments/gateway.js
- frontend/src/features/analytics/{Reports.jsx,reports.css}, frontend/src/features/profile/Account.jsx, frontend/src/layouts/Dashboard.jsx and frontend/src/app/router.jsx
- ReadMe.md, this report, [test guide](../testing/phase-12.md), [API](../api/phase-12.md), [database and performance](../database/phase-12.md), [security](../security/phase-12.md), [reporting guide](../analytics/phase-12.md) and [metrics](../analytics/metric-definitions.md)
