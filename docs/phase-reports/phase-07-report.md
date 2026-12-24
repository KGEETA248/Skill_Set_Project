# Phase 07 · Assignment Management

## Review status

Implemented for Development. Manual acceptance pending. Phase 06 checkpoint a07eb9dd469f40682c12921f228452848014e83d was created locally on phase/06-digital-library-management after review of the staged paths. Commit message `feat: complete phase 06 digital library management`. Previous checkpoint a5d4b2e. Current branch phase/07-assignment-management. Phase 07 remains uncommitted. No remote push.

The audit covered the repository structure, architecture section 9.3, README, previous phase reports, current role middleware and sessions, teaching allocations, academic hierarchy, enrollment, seat reservations and batch changes, learning and library services, scanner and migration runner. No separate FRD, PRD or requirements traceability matrix was found. This report maps implementation to the Phase 07 brief. Full approved requirements coverage cannot be independently established.

## Role coverage

- **Admin** has read-only assignment and roster monitoring, reference and submitted files, versioned evaluations, modification history, recent events, current and historical participation, course, subject, target batch and Faculty reports, Student filters and CSV. No grading action.
- **Faculty** creates and manages owned assignments within current teaching grants. Course/subject and optional module/topic and batch relationships are validated. Batch-only grants do not permit a course-wide assignment. Faculty review final work, save private grades, release marks, correct released results and issue authorized revision requests.
- **Student** sees available tasks for verified paid, valid enrollments. Matching actual membership is required for batch-specific tasks. A reservation alone is insufficient. The Student can save a private draft, manage verified files, review, confirm submission, see immutable receipts and history, receive released feedback and respond to individual revision requests.

[API, report counting rules and access](../api/phase-07.md) distinguish unique eligible Students, eligible Student–assignment pairs, current participation and historical work. Activity and dashboard indicators use persisted events and timestamps. No email delivery or general notification center was added.

## Data, lifecycle and safeguards

Applied only 1802000000000_assignments.js to verified Skill_Set Development. Six additions cover assignments, versioned work, files, evaluations, requests and events. The inventory reached 43 tables including seven migration records. No prior migration replay, resets, existing schema replacements or Production changes.

[Lifecycle and database notes](../database/phase-07.md) describe the status model. Faculty publishes drafts and may close, reopen, unpublish or archive where permitted. Server time governs deadlines. A successful finalization freezes one version, records the effective deadline and late flag, and is safe to retry by version ID. Teacher feedback and scores are append-only and checked against the assignment maximum. Grade drafts are hidden from Students. A revision requires a new Faculty request and preserves all previous versions.

Existing role checks, mandatory password change, CSRF, rate limiting, parameterized queries, account and academic locks, revision checks and database constraints protect changes. [Private file storage](../storage/phase-07.md) reuses the mandatory scanner, 20 MiB document setting and authenticated delivery from prior phases. Metadata and UUID references stay in PostgreSQL. Office formats download for review. Preview supported attachments after scanning. No code execution.

## Provisional decisions and limitations

- One subject and optional batch per assignment. The creator must retain scope. Existing work, including a private draft, freezes targeting, instructions, attachments and grading rules. Deadline extensions are separately audited. Browser-local date display is used.
- The configurable default is five files per reference set or submission version. Faculty selects allowed response formats. A saved answer or accepted attachment is required. No automatic penalties, pass threshold or independent retries. Each explicit request authorizes one next version before a revised deadline. There is no fixed lifetime revision cap.
- Lists return 15 items per page after in-memory filtering of scoped data. High-volume throughput, scanner operation, time-bound concurrency, device behavior and manual workflows remain unverified. Reload for fresh state after availability, deadline or eligibility changes. Files already downloaded cannot be recalled.
- Access follows active accounts and existing enrollment validity. Phase 04 has no separate enrollment revocation column. No change to the approved refund review behavior. No certificates or academic completion decisions.

## Verification and manual sequence

ESLint and the production frontend build exited 0. Backend syntax and redacted Development module imports succeeded. PostgreSQL accepted 11 prepared statements for syntax and schema review without execution. Verified pooled read, insert and update privileges on the six new tables. No automated test suites, browser automation, payments or test emails were run. No manual outcome is certified.

1. From F:\Skill_Set_Project run `npm.cmd run dev`. Use separate local browser profiles.
2. In [Faculty Assignments](http://localhost:5173/faculty/assignments) create, preview and publish a disposable assignment with a verified reference document and revision permission.
3. In [Student Assignments](http://localhost:5173/student/assignments) use an existing eligible Student. Save a draft, attach a file, inspect it and confirm submission.
4. As Faculty review, save a private grade, check Student visibility, release and request revision. Submit the revision, evaluate and inspect prior versions.
5. Open [Admin Assignments](http://localhost:5173/admin/assignments) and [Admin Reports](http://localhost:5173/admin/assignments/reports). Check monitoring, counts and CSV. Follow the [62 manual cases](../testing/phase-07.md) including previous-phase regressions.

## File inventory

- Root ReadMe.md. No new dependency or manifest change.
- backend/.env.example, backend/scripts/migrate.js, backend/src/config/env.js, backend/src/middleware/access.js and backend/src/routes/index.js.
- backend/src/db/migrations/1802000000000_assignments.js and backend/src/modules/assignments/{policy,workflow,files,reports,routes}.js.
- frontend/src/app/router.jsx, frontend/src/layouts/Dashboard.jsx and frontend/src/features/learning/Files.jsx.
- frontend/src/features/assignments/{Assignments,Details,Forms,Reports}.jsx and assignments.css.
- docs/phase-reports/phase-07-report.md and phase-07.md under docs/api, docs/database, docs/storage and docs/testing.

## Carryover

Razorpay webhook configuration, automatic reservation expiry, payment reconciliation, Admin coupon management and remaining Phase 04 payment scenarios remain outstanding. Phase 05 video playback and progress, Phase 06 PDF rendering and malware scanning still need manual verification. Production storage selection and missing FRD, PRD and traceability documents remain open. Checkpointing does not certify these items. Phase 08 has not started.
