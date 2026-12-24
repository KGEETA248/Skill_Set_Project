# Phase 11 · Course completion and certificates

**Development implementation ready for manual review. Functional acceptance pending.**

## Scope and checkpoint

Local checkpoint 937bb85b026281d3d7d7547d95a89ed868f9e1cf follows cd01c2fd60167b0253df9dff5db2a32e8e1c92c2. Message `feat: checkpoint phases 09 and 10 communication and support`. Reviewed all 40 staged paths and checked whitespace and credential patterns. The checkpoint preserves incomplete QA. The prior worksheet records one passed, 15 blocked and 94 untested cases, with no confirmed defect in the register. No claim of prior acceptance.

Phase 11 work remains uncommitted on `phase/11-course-completion-certificates`. No push, Production changes or Phase 12 work. Reviewed the architecture, README, prior reports, QA documentation, migration conventions and relevant account, academic, payment, progress, assessment, storage and notification services. Standalone FRD, PRD and traceability matrix remain missing. Coverage follows this brief and explicit Development decisions.

## Delivered workflows

- Admin uses the existing course editor for counts and pass percentage and course details for minimum lecture coverage, specific mandatory items, preview and version history. Completion monitoring includes unmet checks, scoped reporting, filtered CSV, recalculation, saved template preview, correction, retry, revocation and audit records. No manual eligibility override.
- Faculty see assigned academic contexts, roster, completion and certificate state. Released item scores are limited to assigned subjects and batches. Course-wide summary indicators reflect the full course. Faculty cannot issue, correct, revoke or download private certificates.
- Students see current requirements in My Courses and private issuance history under My Certificates. Existing Test Mode and learning links remain. Students preview, download, verify and contact support for errors.
- Public verification accepts a high-entropy number or random QR identifier. It returns test status and minimal course and issue information. No Student name or private download.

## Rules and lifecycle

The user explicitly approved immediate automatic test issuance without recommendation or approval and limited public verification for Development. These supersede the proposed architecture for this phase. The architecture file is unchanged. Latest criteria apply until completion. Latest submitted attempts need released results. Current lecture completion uses persisted progress for the current file. Course coverage is separate from the individual viewing threshold. Combined assessment count includes quizzes and exams. Course percentage applies per required graded item in addition to any paper minimum. Zero or missing requirements cannot issue.

Completion freezes evidence and criteria version. Later eligibility failures flag review without rescinding prior history. Admin recalculation and changed activity events use the same backend evaluator. The Development worker processes queued records through database transactions. Unique active and pending indexes and stable numbers protect retries. A correction creates a linked record. A replacement supersedes its predecessor only once the new PDF is saved. Explicit revocation retains history and changes verification immediately.

Phase 10 handles completion, eligibility, generated and ready, corrected and revoked notices. Email requires opt-in and uses the existing Gmail transport. No real email delivery was tested.

## Reporting definitions

Student counts use unique accounts in the Admin filtered set. Completion rates count earned enrollments divided by matching enrollments, grouped by course or batch labels. Learning counts unfinished rows with access. Eligible is current criteria satisfaction. Certificate counts use issuance records, so a replacement can contribute to both the reissued and valid totals. Filters select enrollments with matching history. The CSV includes the full filtered set. Paging displays ten enrollments at a time.

## Data and verification

- Verified the non-default Neon Development branch and both endpoint settings. Applied only 1806000000000_certificates.js. Ledger increased to 11. Five new tables, the activity view, triggers and an additive criteria extension preserve existing records. Application SELECT, INSERT and UPDATE privileges confirmed on five tables.
- Existing payment documents are TXT downloads. Added pdfkit ^0.21.0 for printable backend PDFs and qrcode ^1.5.4 for local QR embedding. PostgreSQL stores the PDF atomically with issuance. No new public storage provider. Test watermark and local verification base use the existing configured origin.
- Backend syntax, Development imports, Test Mode configuration, 30 SQL preparation checks, ESLint and frontend production build passed. Main bundle 477.60 kB, award chunk 12.74 kB. Git whitespace and changed-file secret checks performed.
- No test suites, browser automation, payment transactions, manufactured grades or test emails. No end-to-end certificate, QR, PDF or concurrency result claimed.

## Manual review order

Run `npm.cmd run dev` from the workspace root if stopped. Use the [60-case guide](../testing/phase-11.md).

1. Select a disposable [Admin course](http://localhost:5173/admin/courses) and compare the saved criteria and assigned work.
2. Compare [Student My Courses](http://localhost:5173/student/courses), [Faculty monitoring](http://localhost:5173/faculty/certificates) and [Admin completion](http://localhost:5173/admin/certificates).
3. Use a genuinely eligible Development fixture. Recalculate existing enrollments explicitly when no new event is available. Confirm the [Student portal](http://localhost:5173/student/certificates) and inspect the PDF and QR locally.
4. Check [public verification](http://localhost:5173/verify-certificate) while signed out, then exercise correction, replacement, revocation, access boundaries and delivery using authorized test data only.

## Limitations and pending work

Development-wide queue invalidation and in-memory filtering need scaling work before deployment. Existing records are not bulk issued at migration. Named requirements select individual course-wide activities. No separate subject or topic requirement switch, separate quiz count, signatory image or accreditation was introduced. Select individual activities to express mandatory curriculum work. New generation and reissue require current eligibility, including active access and no refund. Approval for Production policy remains pending. Localhost QR codes require the local application. Verify fonts, long names, page fit, scanner behavior, email, rate limiting, accessibility, expiry and concurrent requests manually.

Outstanding earlier work includes Razorpay webhook setup, reservation expiry, reconciliation, coupon management, manual payment and academic verification, reminder lead times, production storage selection, malware scanner verification, pending prior QA and missing planning documents.

## File inventory

- backend/package.json, package-lock.json, backend/scripts/migrate.js and backend/src/db/migrations/1806000000000_certificates.js
- backend/src/modules/completion/{engine,pdf,routes}.js, backend/src/modules/courses/manage.js, backend/src/modules/communication/{policy,recipients,worker}.js and backend/src/routes/index.js
- frontend/src/features/completion/Awards.jsx, frontend/src/features/admin/Academic.jsx, frontend/src/features/payments/Payments.jsx, frontend/src/layouts/Dashboard.jsx and frontend/src/app/router.jsx
- ReadMe.md, this report, [manual testing](../testing/phase-11.md), [API](../api/phase-11.md), [database](../database/phase-11.md), [security](../security/phase-11.md) and [certificate operations](../certificates/phase-11.md)
