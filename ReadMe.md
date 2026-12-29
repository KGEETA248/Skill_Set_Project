# Skill Set

## Phase 13.1 · database access

Follow the [restricted runtime setup](docs/database/runtime-permissions.md) before starting the API. Use backend/.env.runtime for application settings. The legacy backend/.env is no longer loaded. Use the separate migration process only for authorized work. These instructions supersede older environment examples.

## Phase 13 · Development stabilization

Read the [review report](docs/phase-reports/phase-13-report.md), [manual workbook](docs/testing/phase-13.md) and [release gates](docs/deployment/production-readiness-checklist.md). From the repository root run `npm.cmd run dev` and visit http://localhost:5173/login. Development migration 12 is already applied. Admin → Payments contains course coupons, reconciliation and review history. Use Razorpay Test Mode only. [Webhook setup](docs/security/security-audit.md) requires private user configuration. Leave RESERVATION_MINUTES unset. Approved reminder defaults are active for future triggers. No deployment approval.

Skill Set is an online tutorial and learning management platform for Admin, Faculty and Student users. Phase 01 adds the public website and sample lessons to the Phase 00 health API. The [architecture](architecture.md) describes future scope. Phase 02 adds authentication, administrator provisioning, profiles and three protected dashboard shells. Phase 03 adds Admin academic management, scoped Faculty views and a database-backed public catalogue. Phase 04 adds [Test Mode payments, enrollment and Admin batch allocation](docs/phase-reports/phase-04-report.md). Phase 05 adds private recorded lectures and study materials.

## Phase 12 · Dashboards, analytics and reports

Run `npm.cmd run dev` at the project root and sign in. Use the existing dashboard or Reports Centre. Current cards and UTC-filtered reports use the signed-in account's permissions. Historical captures without order-specific mode evidence appear as UNKNOWN. All Development certificates are tests.

See the [Phase 12 report](docs/phase-reports/phase-12-report.md), [manual guide](docs/testing/phase-12.md), [report controls](docs/analytics/phase-12.md) and [metric definitions](docs/analytics/metric-definitions.md).

## Phase 11 · Course completion and certificates

Use `npm.cmd run dev` from the root. The Development migration is applied. Admin and Faculty use Course completion. Students use My Courses and My Certificates. Only Development test certificates are supported. Local verification is available at http://localhost:5173/verify-certificate.

See the [Phase 11 report](docs/phase-reports/phase-11-report.md), [certificate operations](docs/certificates/phase-11.md) and [manual cases](docs/testing/phase-11.md). Manual acceptance remains pending.

## Phases 09 and 10 · Communication and support

Run `npm.cmd run dev` in PowerShell from the project root. Sign in at http://localhost:5173/login. Both additive migrations are applied on Development. Use the role dashboard for doubts, messages, announcements, notifications and support. Admin has aggregate reports without a private chat reader.

Start with the [combined review](docs/phase-reports/phase-09-10-combined-report.md), [Phase 09 cases](docs/testing/phase-09.md) and [Phase 10 cases](docs/testing/phase-10.md). The API hosts a Development worker. Optional email starts off. Reminder lead times are unset until configured. See [delivery and scheduling](docs/notifications/phase-10.md). Mandatory upload scanning remains enabled.

## Phase 08 · Quizzes and examinations

Run `npm.cmd run dev` from this directory. The Development migration is applied. Faculty create bank questions and papers at /faculty/assessments. Students start or resume at /student/assessments. Admin monitor /admin/assessments. See the [report](docs/phase-reports/phase-08-report.md), [manual guide](docs/testing/phase-08.md), [API](docs/api/phase-08.md), [database notes](docs/database/phase-08.md) and [security rules](docs/security/phase-08.md).

## Phase 07 · Assignment Management

Run `npm.cmd run dev` from the project root and open http://localhost:5173. The Development migration is already applied. No new dependency or storage provider is required.

- Faculty use /faculty/assignments to select a subject and audience, save a draft, upload instructions, publish and review submitted versions.
- Students use /student/assignments to save a private draft, upload, review and submit. Only released grades and authorized revision requests appear.
- Admin use /admin/assignments for read-only monitoring. Staff can open reports and filtered CSV exports.

See the [implementation report](docs/phase-reports/phase-07-report.md), [manual guide](docs/testing/phase-07.md), [API and count definitions](docs/api/phase-07.md), [migration and state transitions](docs/database/phase-07.md) and [private upload settings](docs/storage/phase-07.md).

## Phase 06 · Digital Library

Run `npm.cmd run dev` from the project root. For a fresh checkout run `npm.cmd ci` first. The Development library migration is already applied. The existing private storage and scanner remain required. See [setup](docs/storage/phase-06.md).

- Admin use /admin/library to manage categories, books, publication and contributions.
- Faculty use /faculty/library to add and manage books for assigned academic scope. Admin publication approves a contribution.
- Students use /student/library to read published course books, save titles and manage bookmarks. Lecture materials remain in My Courses.

See the [review report](docs/phase-reports/phase-06-report.md), [manual test guide](docs/testing/phase-06.md), [schema](docs/database/phase-06.md) and [API](docs/api/phase-06.md).

## Phase 05 review

Run `npm.cmd run dev` from the root. For a fresh checkout install workspace dependencies first with `npm.cmd ci`. Development already has the learning migration. No new storage account or secrets are required. Use [storage instructions](docs/storage/phase-05.md) to check the local malware scanner and file limits.

- Faculty use /faculty/learning to author, upload, preview and publish within assigned topics.
- Admin use /admin/learning to inspect coverage and visibility.
- Enrolled Students start at /student/courses. Use an existing paid Development enrollment.

Read the [completion report](docs/phase-reports/phase-05-report.md), [manual cases](docs/testing/phase-05.md), [API](docs/api/phase-05.md) and [database notes](docs/database/phase-05.md).

## Phase 03 review

Start with [the completion report](docs/phase-reports/phase-03-report.md), [manual checks](docs/testing/phase-03.md), [API](docs/api/phase-03.md) and [schema](docs/database/phase-03.md). The verified Development migration is already applied. Start both applications with `npm.cmd run dev` from the project root. No seed data was added.

Sign in to /admin/dashboard. Create an active category and draft course, select a currency and configure pricing and completion criteria. Under /admin/subjects add a subject, module and topic. Review the syllabus and publish from course details. Assign verified Faculty from a course, batch or Faculty profile. Public visibility needs separate approval on the assignment.

## Phase 02 development

Read the [setup and 41 manual checks](docs/testing/phase-02.md) before starting. Authentication requires a private SESSION_SECRET. Configure Gmail SMTP with an app password in backend/.env.runtime before registration. See section 2 of the manual guide for verification and reset checks. The development-only migration is already applied. Do not rerun it on startup. Create the first administrator only through the protected bootstrap procedure.

See the [Phase 02 report](docs/phase-reports/phase-02-report.md), [database design](docs/database/phase-02.md) and [API reference](docs/api/phase-02.md). Authentication and email verification were reported tested by the user. Recheck them during Phase 03 review.

## Local setup

Use Git, Node 24 LTS (.nvmrc) or the installed Node 26, npm 11 and optionally VS Code. Run these PowerShell commands from the repository root. On other shells use npm in place of npm.cmd.

```powershell
npm.cmd ci
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
if (!(Test-Path backend/.env.runtime)) { Copy-Item backend/.env.example backend/.env.runtime }
# Configure SESSION_SECRET using the linked guide before starting.
npm.cmd run dev
```

Open http://localhost:5173 for the public site. For the original diagnostics page, open http://localhost:5173/foundation and press **Check connection**. Stop with Ctrl+C. Restart after environment changes. For independent processes, use separate terminals with `npm.cmd run dev:backend` and `npm.cmd run dev:frontend`. Run `npm.cmd run lint` for static checks and `npm.cmd run build` to produce frontend/dist.

## How it fits together

Two npm workspaces share a lockfile. React Router renders the JavaScript SPA. Vite with Tailwind CSS proxies /api/v1 to Express at http://localhost:5000. The modular monolith uses a single server-side pg pool. Production needs its own same-origin reverse proxy.

- frontend/.env contains public VITE_APP_NAME and VITE_API_BASE_URL only. Keep the relative path /api/v1 for local development.
- backend/.env.runtime uses Node's environment loader. NODE_ENV defaults to development, PORT to 5000, APP_ORIGIN to http://localhost:5173 and LOG_LEVEL to info. If changing PORT update the proxy target in frontend/vite.config.js. APP_ORIGIN is validated and reserved for future origin checks. Use a protected SESSION_SECRET for persistent sessions.
- Use the Development skill_set_runtime login with a direct or pooled URL as DATABASE_URL in backend/.env.runtime. Only migration operators use the direct MIGRATION_DATABASE_URL. Never share or commit credentials.
- The pool uses explicit connection fields and verified TLS. URL query options do not override TLS settings. See [pg SSL configuration](https://node-postgres.com/features/ssl) and [Neon pooling](https://neon.com/docs/connect/connection-pooling).

| GET endpoint | Expected behavior |
| --- | --- |
| /api/v1/health/live | 200 with data.status live, independent of Neon |
| /api/v1/health/ready | 200 with data.status ready and database connected after SELECT 1, otherwise 503 DATABASE_UNAVAILABLE |

The user confirmed Neon connectivity during Phase 00. Recheck locally after any configuration changes. See the [Phase 00 report and walkthrough](docs/phase-reports/phase-00-report.md).

## Public website

Use [the manual worksheet and implementation report](docs/phase-reports/phase-01-report.md) for review. If your existing installation predates Phase 01, stop development servers and run `npm.cmd ci` before restarting. Preserve local environment files.

- Visit /courses for published records and /faculty for approved public profiles. The six silent sample clips are separate at /samples/python and its related links.
- /enquiry and /contact validate sample entries only. They send nothing. /login and /register now use the authentication API. Checkout uses Razorpay Test Mode. Prices and approved profiles come from the database. Testimonials are illustrative. Policy pages are drafts.
- /foundation retains the Phase 00 checker. Public content remains available independently of account services. A deployed host must handle client routes with an index.html fallback after API and static asset routing.
- Standalone examples and FAQs live in frontend/src/features/public/data.js. The app uses locally packaged Manrope and Lucide icons. Media provenance is documented in the report.

## Phase 14 staging

See [Vercel preparation](docs/deployment/vercel-deployment-guide.md) before deploying.
