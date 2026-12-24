# Skill Set · Combined Phase 09 and 10 review

**Development implementation ready for manual review. Acceptance is pending.**

## Checkpoint and scope

The Phase 08 branch was phase/08-quizzes-examinations. Reviewed its 18 changes, checked the staged inventory, whitespace and secret patterns, then created local checkpoint cd01c2fd60167b0253df9dff5db2a32e8e1c92c2 with message `feat: checkpoint phase 08 quizzes and examinations`. Parent 5c4a599010ab30d810f7681ab2e0fb189fad477c. This records implementation only. No earlier manual checks were certified.

Current branch `phase/09-10-communication-notifications-support`. Combined changes are uncommitted. No remote push, Production changes or Phase 11 work.

The audit covered the architecture, README, Phase 00–08 reports, session and role controls, curriculum hierarchy, Faculty scope, enrollment and batch allocation, Gmail and payment mail, event and audit records, private disk scanner and migrations. No standalone FRD, final PRD or detailed traceability matrix was available. This maps provisionally to the combined brief and architecture, including FAC-089–101 and STU-109–122 for communication. Full approved coverage cannot be certified. Architecture stage 10 also mentions reviews, settings and public administration. This implementation follows the combined brief and leaves unrelated modules outside scope.

## Role coverage

| Role | Phase 09 | Phase 10 |
|---|---|---|
| Student | Own dashboard, private or explicitly shared subject questions, replies, resolution, reporting, eligible Faculty chat | Personal inbox, preferences, targeted announcements and own tickets |
| Faculty | Assigned scope, response metrics, clarification and resolution, participant chat | Academic announcements, personal inbox and preferences, own support |
| Admin | Doubt search, performance, moderation and flagged metadata without private chat bodies | Platform, role and academic announcements, ticket assignment, priority, due targets, private notes, delivery and activity reports, CSV |

### Phase 09

[Implementation and lifecycle](phase-09-report.md) · [Manual cases](../testing/phase-09.md) · [API](../api/phase-09.md) · [Data](../database/phase-09.md) · [Security](../security/phase-09.md)

The first Faculty response sets the first-response clock. Student follow-ups request another answer. Resolution and reopening retain events and replies. Closure is final. Academic questions default to private with assigned Faculty and Admin oversight. PostgreSQL chat is separate from shared discussion. Foreground polling, cursor history, participant checks, request UUIDs and durable acknowledgements support recovery. Enrollment expiry and assignment changes block unauthorized history and downloads.

### Phase 10

[Implementation and lifecycle](phase-10-report.md) · [Manual cases](../testing/phase-10.md) · [API](../api/phase-10.md) · [Data](../database/phase-10.md) · [Security](../security/phase-10.md) · [Event, retry and email mapping](../notifications/phase-10.md)

Transactional triggers and direct communication events feed one durable outbox for new account, payment, enrollment, allocation, learning, library, assignment, assessment, doubt, chat, announcement and support activity. Workers validate recipients, respect preferences and deduplicate. Existing Gmail verification, reset and Test Mode payment paths remain separate. The same transporter handles opt-in HTML and plain-text mail with bounded retries and safe diagnostics.

Drafts can be scheduled or published with expiry, withdrawn for editing or archived. Faculty must retain scope. Academic recipients are eligible Students. Support has an Admin queue, optional deadlines and private notes. Replies move tickets between in progress and waiting for user. Resolution can be reopened or confirmed closed. Support changes no other domain records.

## Database, storage and dependencies

Neon identified Development as non-default. Direct and pooled endpoint and database checks matched the Development compute. Two ordered migrations added 12 tables, membership view, functions and 12 source triggers. Schema inventory including history went from 48 to 60 tables and migration count from eight to ten. The application account has SELECT, INSERT and UPDATE on each new table and SELECT on comm_members. Initial checks counted zero jobs and zero notices.

No dependency additions or credential changes. Existing Express, pg, Zod, Nodemailer, React Query, Vite, upload and scanner infrastructure were sufficient. Scanned private files are claimed once. Plain text, CSRF protection, active sessions, scoped downloads, rate limits and role enforcement apply. Files support PDF, DOCX, TXT, JPEG and PNG, with one file per message or announcement and the configured document size limit.

## Verification

| Check | Result |
|---|---|
| ESLint and production Vite build | Passed after lint corrections. Lazy communication, assignment and assessment screens. Main chunk 476.80 kB versus about 519.68 kB previously. No chunk warning on this build |
| Backend | 15 syntax checks, Development settings and communication imports passed |
| PostgreSQL | 91 statements parsed with PREPARE in a read-only transaction. Syntax and permissions do not prove runtime business behavior |
| Local availability | Frontend and API readiness HTTP 200 |
| Git | 36 expected files, no staged changes. Whitespace checks passed and the changed-file secret pattern scan flagged no matches. Environment files remain ignored |
| Functional verification | Pending. No automated suites or browser automation, Razorpay transactions, real test mail or bulk notifications initiated |

## Recommended manual sequence

1. Run `npm.cmd run dev` from F:\Skill_Set_Project if the services are stopped. Use [login](http://localhost:5173/login) with separate browser profiles and controlled Development accounts. Check [Jobs and Delivery](http://localhost:5173/admin/communication-reports) before creating activity.
2. Submit a private question at [Student doubts](http://localhost:5173/student/doubts). Answer from [Faculty doubts](http://localhost:5173/faculty/doubts). Test course and batch sharing and inspect [Admin monitoring](http://localhost:5173/admin/doubts).
3. Use [Student chat](http://localhost:5173/student/chat) and [Faculty chat](http://localhost:5173/faculty/chat). Check unread counts, files, retries and denied access.
4. Open [Student notifications](http://localhost:5173/student/notifications), adjust preferences, then compare [Admin announcements](http://localhost:5173/admin/announcements), [Faculty publishing](http://localhost:5173/faculty/announcements) and [Student readership](http://localhost:5173/student/announcements).
5. Create [Student](http://localhost:5173/student/support) and [Faculty](http://localhost:5173/faculty/support) tickets. Work through the [Admin queue](http://localhost:5173/admin/support), verify internal note isolation, reopen, export and inspect [overview](http://localhost:5173/admin/communication).
6. Complete the two worksheets, including controlled email, configured deadlines, recovery, object denial and prior regression cases. All 110 result and pass/fail cells are for manual completion.

## Provisional rules and limitations

No lead times or support SLA were approved. Reminder lead variables are absent and reminders stay disabled until configured. Scheduled announcements use explicit timestamps. Optional email defaults off. No automatic retention or orphan cleanup. Polling is near-real-time and depends on a running Development API. Large recipient fan-out, full history events, large contact lists, process-local throttling, provider ambiguity and private disk capacity need production review. CSV exports one authorized page. Browser behavior, scanning, concurrency and email receipt remain unverified.

Carry forward Razorpay webhook setup, automatic reservation expiry, payment reconciliation, Admin coupons, remaining manual payment verification, recorded video playback, learning progress, PDF rendering, malware scanning, assignment concurrency, examination timer and scoring, production storage selection and missing requirements documents. Continue monitoring bundle size even though this build no longer warns.

## Changed files

- `ReadMe.md`
- `backend/scripts/migrate.js`
- `backend/src/config/env.js`
- `backend/src/db/migrations/1804000000000_communication.js`
- `backend/src/db/migrations/1805000000000_notifications.js`
- `backend/src/integrations/email/send.js`
- `backend/src/middleware/access.js`
- `backend/src/modules/communication/announcements.js`
- `backend/src/modules/communication/policy.js`
- `backend/src/modules/communication/recipients.js`
- `backend/src/modules/communication/reports.js`
- `backend/src/modules/communication/routes.js`
- `backend/src/modules/communication/threads.js`
- `backend/src/modules/communication/worker.js`
- `backend/src/routes/index.js`
- `backend/src/server.js`
- `docs/api/phase-09.md`
- `docs/api/phase-10.md`
- `docs/database/phase-09.md`
- `docs/database/phase-10.md`
- `docs/notifications/phase-10.md`
- `docs/phase-reports/phase-09-10-combined-report.md`
- `docs/phase-reports/phase-09-report.md`
- `docs/phase-reports/phase-10-report.md`
- `docs/security/phase-09.md`
- `docs/security/phase-10.md`
- `docs/testing/phase-09.md`
- `docs/testing/phase-10.md`
- `frontend/src/app/router.jsx`
- `frontend/src/features/communication/Bell.jsx`
- `frontend/src/features/communication/Hub.jsx`
- `frontend/src/features/communication/News.jsx`
- `frontend/src/features/communication/Shared.jsx`
- `frontend/src/features/communication/Threads.jsx`
- `frontend/src/features/learning/Files.jsx`
- `frontend/src/layouts/Dashboard.jsx`
