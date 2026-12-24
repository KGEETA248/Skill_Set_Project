# Phase 08 · Quizzes and examinations

## Review status

Implemented for Development and awaiting manual acceptance. Local Phase 07 checkpoint 5c4a599010ab30d810f7681ab2e0fb189fad477c follows a07eb9d. Commit message `feat: complete phase 07 assignment management`. Staged paths were inspected and scanned. Current branch phase/08-quizzes-examinations. Phase 08 remains uncommitted. No push or certification of earlier manual results.

Reviewed repository inventory, architecture section 9.4, README, reports through Phase 07, auth, academic scope, enrollment, batch allocation, completion criteria, assignment grading, private storage and migration conventions. No standalone FRD, PRD or detailed traceability matrix was available. Coverage follows the supplied brief and is provisional.

## Features

- Admin monitors scoped schedules, assessment details, paper settings, rosters, participation, submission times, grades, activity and reports. No Admin grading routes.
- Faculty use assigned paths and their own searchable bank. Create new questions in the bank before selecting them for a paper. Draft edits allow schedule, order, per-item marks and shuffle settings. Publication freezes a snapshot. Owners can review submitted attempts, draft and complete written evaluation, correct scores with history, authorize extra attempts when configured, and release individual or bulk results.
- Students see authorized course and batch assessments, instructions and attempt history. A timed interface provides question navigation, answer and review flags, save states, retry, resume and final confirmation. Released results include marks, percentage, feedback, optional threshold outcome and permitted answer review. Role-scoped reports support search, filtering, grouped averages and CSV export.
- Single, Multiple and Boolean are objective. Exact-set matches only. Short and Descriptive responses require manual review when answered. No automatic penalties. No retake aggregation for course completion. Existing course criteria are preserved. No certificate changes.

## Data and controls

Applied only 1803000000000_assessments.js on verified Neon Development. Five new tables, eight migrations and 48 total tables. No existing table reset. [Database structure and lifecycle](../database/phase-08.md).

The deadline is capped at window close. PostgreSQL holds attempts, versioned saves and scoring snapshots. Row locks and unique constraints protect retries. Server sweeps and request-time reconciliation handle closed browsers. Unsaved local edits may be lost. Result release requires closure, complete evaluation and authorized Faculty. See [security and policy choices](../security/phase-08.md) and [API, reporting and counting rules](../api/phase-08.md).

## Verification

ESLint passed after removing an unused import. Backend syntax and Development configuration imports passed. PostgreSQL prepared eight statements without executing them. Verified migration inventory and pooled privileges. Production frontend build succeeded with a Vite warning about the main JavaScript chunk exceeding 500 kB. No automated suites, browser automation, test emails or payment transactions. Timer behavior, network recovery, grading, concurrent tabs, permission checks and regression scenarios require manual review.

## Manual sequence

1. Run `npm.cmd run dev` and use separate local profiles. No new packages, credentials or migration rerun needed.
2. In [Faculty assessments](http://localhost:5173/faculty/assessments) create one question of each type, create a timed quiz or exam, set audience and explicit limits, preview and publish.
3. In [Student assessments](http://localhost:5173/student/assessments) use an existing paid eligible account. Start, save, refresh and continue, submit and inspect pending status. Use separate attempts for timeout and retake checks.
4. Faculty grade written responses and close after all active attempts end. Release completed results. Verify Student history and [Admin monitoring](http://localhost:5173/admin/assessments). Complete the [75 manual cases](../testing/phase-08.md).

## Files and limitations

- ReadMe.md, backend/scripts/migrate.js, backend/src/routes/index.js, backend/src/db/migrations/1803000000000_assessments.js and backend/src/modules/exams/{engine,data,routes}.js.
- frontend/src/app/router.jsx, frontend/src/layouts/Dashboard.jsx and frontend/src/features/exams/{Editor,Exams,Reports,Run}.jsx.
- docs/phase-reports/phase-08-report.md and phase-08.md in docs/api, docs/database, docs/security and docs/testing.

Settings are provisional. No mandatory percentage, duration or retake count is preselected. Whole marks, manual written scoring, explicit additional-attempt authorization and release after closure are used. Technical limits include 200 questions, 20 options and shared JSON body size. Browser pagination operates on scoped data. Large banks, frequent autosaves, shared write locks and multiple backend instances need capacity review. Refresh lists when schedules or instructor actions change. Only the current Development reconciliation mechanism is configured.

Outstanding work includes Razorpay webhook setup, automatic reservation expiry, payment reconciliation, Admin coupon management and remaining payment verification. Video playback and progress, PDF rendering, malware scanning, assignment functionality and concurrency still need manual verification. Production storage selection and missing requirements documents remain open. Phase 09 has not started.
