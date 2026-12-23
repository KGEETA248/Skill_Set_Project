# Skill Set · Phase 03 · Admin academic management

## 1–3. Purpose, audit and checkpoint

Provide database-backed academic administration and scoped access without payments, enrollment or learning delivery. Reviewed architecture.md, README, previous phase reports, Phase 02 API and schema documents, migration history, workspace manifests, existing sources, route guards, role dashboards, public UI and pending Git changes. The user reported successful Phase 02 authentication and email verification. Those checks were not repeated by the agent.

The approved 33 Phase 02 paths were staged by name and scanned for credential patterns. No matches or real environment files appeared in the checkpoint. Local commit **7347f5f** uses the requested message **Complete Phase 02 - Authentication and role management**. Phase 03 began on a clean branch named **phase/03-admin-academic-management**. Prior commits include 93093e0 and ad6d124.

## 4–5. Delivery and provisional traceability

The 409 functional requirements and 34 business rules remain the baseline. No FRD, final PRD or detailed RTM was present under requirements. The following are implementation groups based on the Phase 03 brief and architecture, not assertions about missing individual clauses. All runtime behavior awaits manual testing.

| References | Implemented scope | Limits |
| --- | --- | --- |
| ADM-011–023 | Categories, courses, ordered subjects, modules, topics, syllabus, publication and archival | No recorded lessons or private uploads |
| ADM-024–048 | Account lookup, approved Faculty fields, password reset initiation, status, scope, assignment revisions, batch lifecycle and capacity | Partial. No student allocation, enrollment or performance |
| ADM-057–065 | Configurable price, fixed discount, full payment preview and revision history | Partial. No tax, checkout, transactions, refunds or receipts |
| FAC-011–014 | Assigned course and subject syllabus and explicit batch scope | Partial. Read-only, no authoring or student records |
| STU-019–025 | Explore Courses uses the published catalogue with details and fees | Partial. No enrollment or paid access |
| PUB-01–05 | Live categories, featured courses, filters, details, public profiles, preserved About page | Profiles require affirmative approval per assignment |
| Common platform requirements | Existing database sessions, CSRF, validated roles, safe errors, audit, responsive UI | Manual security and accessibility confirmation pending |
| BR-06, BR-07, BR-15, BR-26, BR-27, BR-30, BR-31, BR-33 | Provisional boundary review covers Admin ownership, hierarchy consistency, full-payment pricing, Faculty scope and restricted public views | Rule-level text unavailable. Future workflow compliance is unverified |

User-approved provisional rules require an active category, complete fields, a positive net fee and at least one live subject, module and topic chain. Only active assigned Faculty with explicit per-course approval appear publicly. Admin selects ISO currency and optional fixed discount. Currency and tax choices for production remain open.

## 6–8. Database, migration and API

[Schema, indexes, lifecycle and recovery](../database/phase-03.md) · [REST contracts](../api/phase-03.md)

Verified both local connection targets against Skill_Set Development, excluding the primary and default branch. Applied only 1790000000000_academics.js using the direct connection. The original eight table names remained, nine academic tables were added and history advanced from one entry to two. The pooled runtime role has read, insert and update privileges on each new table. No account data was modified by the migration. No synthetic records, payments or enrollments were inserted. Production was untouched. Do not rerun migrations for normal startup.

## 9. Pages and navigation

- /admin/dashboard uses nine real counts. /admin/categories manages category records.
- /admin/courses, /admin/courses/create, /admin/courses/:id and /admin/courses/:id/edit cover pricing, criteria, visibility and assignment controls. /admin/subjects selects the course and manages its syllabus.
- /admin/faculty retains /create and adds /:id and /:id/edit for professional details, reset requests and scoped allocation. /admin/students and /admin/students/:id expose only authorized existing accounts.
- /admin/batches, /admin/batches/create, /admin/batches/:id and /admin/batches/:id/edit cover lifecycle, dates and capacity. Save the batch before assigning Faculty.
- /faculty/dashboard displays read-only teaching scope. /student/dashboard links to /courses. Home, footer, enquiry choices, /courses/:slug, /faculty and /faculty/:id consume the public projection.
- /samples/:slug contains six independent, explicitly labeled demonstration clips. The previous /courses/:slug/demo links open a standalone sample only for known sample keys. No demo is linked from a real course. Illustrative testimonials remain labeled separately.

## 10. Complete file inventory

Project-relative paths include tracked and newly created files. Excludes generated builds, dependencies, .git internals and private environment files.

```text
.gitignore
.nvmrc
ReadMe.md
architecture.md
backend/.env.example
backend/package.json
backend/scripts/bootstrap-admin.js
backend/scripts/migrate.js
backend/src/app.js
backend/src/common/auth.js
backend/src/common/logger.js
backend/src/config/database.js
backend/src/config/env.js
backend/src/constants/.gitkeep
backend/src/db/.gitkeep
backend/src/db/migrations/1780000000000_auth.js
backend/src/db/migrations/1790000000000_academics.js
backend/src/integrations/.gitkeep
backend/src/integrations/email/send.js
backend/src/jobs/.gitkeep
backend/src/middleware/access.js
backend/src/middleware/errorHandler.js
backend/src/modules/.gitkeep
backend/src/modules/auth/accounts.js
backend/src/modules/auth/routes.js
backend/src/modules/courses/manage.js
backend/src/modules/courses/read.js
backend/src/modules/courses/rules.js
backend/src/modules/users/routes.js
backend/src/policies/.gitkeep
backend/src/routes/index.js
backend/src/server.js
docs/adr/.gitkeep
docs/api/.gitkeep
docs/api/phase-02.md
docs/api/phase-03.md
docs/database/.gitkeep
docs/database/phase-02.md
docs/database/phase-03.md
docs/deployment/.gitkeep
docs/design/.gitkeep
docs/phase-reports/phase-00-report.md
docs/phase-reports/phase-01-report.md
docs/phase-reports/phase-02-report.md
docs/phase-reports/phase-03-report.md
docs/requirements/.gitkeep
docs/testing/.gitkeep
docs/testing/phase-02.md
docs/testing/phase-03.md
eslint.config.js
frontend/.env.example
frontend/index.html
frontend/package.json
frontend/public/media/frontend.mp4
frontend/public/media/frontend.svg
frontend/public/media/java.mp4
frontend/public/media/java.svg
frontend/public/media/mern.mp4
frontend/public/media/mern.svg
frontend/public/media/python.mp4
frontend/public/media/python.svg
frontend/public/media/sql.mp4
frontend/public/media/sql.svg
frontend/public/media/testing.mp4
frontend/public/media/testing.svg
frontend/public/media/tutor0.jpg
frontend/public/media/tutor1.jpg
frontend/public/media/tutor2.jpg
frontend/src/api/account.js
frontend/src/api/httpClient.js
frontend/src/app/App.jsx
frontend/src/app/router.jsx
frontend/src/assets/.gitkeep
frontend/src/assets/learner.svg
frontend/src/components/.gitkeep
frontend/src/components/AccountForm.jsx
frontend/src/components/ui.jsx
frontend/src/constants/.gitkeep
frontend/src/context/.gitkeep
frontend/src/context/Session.jsx
frontend/src/features/.gitkeep
frontend/src/features/admin/Academic.jsx
frontend/src/features/admin/Accounts.jsx
frontend/src/features/admin/Controls.jsx
frontend/src/features/admin/Curriculum.jsx
frontend/src/features/admin/People.jsx
frontend/src/features/auth/Auth.jsx
frontend/src/features/courses/Courses.jsx
frontend/src/features/faculty/Faculty.jsx
frontend/src/features/profile/Account.jsx
frontend/src/features/public/Home.jsx
frontend/src/features/public/Support.jsx
frontend/src/features/public/catalogue.js
frontend/src/features/public/data.js
frontend/src/hooks/.gitkeep
frontend/src/layouts/.gitkeep
frontend/src/layouts/Dashboard.jsx
frontend/src/layouts/PublicLayout.jsx
frontend/src/main.jsx
frontend/src/routes/.gitkeep
frontend/src/routes/RequireAccess.jsx
frontend/src/styles/academics.css
frontend/src/styles/account.css
frontend/src/styles/index.css
frontend/src/utils/.gitkeep
frontend/vite.config.js
package-lock.json
package.json
```

## 11–13. Changes and dependencies

| Created paths | Purpose |
| --- | --- |
| backend/src/db/migrations/1790000000000_academics.js | Forward-only DDL |
| backend/src/modules/courses/{rules,manage,read}.js | Strict validation, academic transactions, authorized projections and catalogue |
| frontend/src/features/admin/{Academic,Controls,Curriculum,People}.jsx | Entity pages, controls and pagination, hierarchy, directories and grants |
| frontend/src/features/public/catalogue.js | Shared API query, currency scale and integer conversion |
| frontend/src/styles/academics.css | Responsive tables, cards, status and forms |
| docs/{api,database,testing}/phase-03.md and docs/phase-reports/phase-03-report.md | Contracts, design, worksheet and this report |

| Modified paths | Purpose |
| --- | --- |
| backend/scripts/migrate.js | Existing guarded runner with Phase 03 history and inventory checks |
| backend/src/routes/index.js and backend/src/modules/users/routes.js | Session-protected mounting, public router and specialization filter field |
| frontend/src/app/router.jsx and frontend/src/components/ui.jsx | Role routes, live cards and syllabus |
| frontend/src/features/admin/Accounts.jsx | Retains creation while directory moved to People |
| frontend/src/features/{courses/Courses,faculty/Faculty,profile/Account}.jsx | Catalogue and profiles, Admin metrics and Faculty scope |
| frontend/src/features/public/{Home.jsx,Support.jsx,data.js} | Published homepage, enquiry options and separation of standalone samples |
| frontend/src/layouts/{Dashboard,PublicLayout}.jsx | Sidebar and footer links |
| ReadMe.md | Current setup and review links |

No new dependencies. Reused React Router, React Query, existing components and styles, Express, Zod, pg, node-pg-migrate and the Phase 02 account service.

## 14. Permissions

| Action | Admin | Faculty | Student or public |
| --- | --- | --- | --- |
| Academic records, fee and criteria changes | Yes | No | No |
| Faculty provisioning, reset initiation and grants | Yes | No | No |
| Account directories and permitted status changes | Yes | No | No |
| Teaching scope | Manage | Assigned read-only | No |
| Published catalogue and approved profiles | Yes | Yes | Yes |
| Student creation by operator, paid access and payment handling | No | No | No |

## 15–18. Verification, issues, deferrals and safeguards

[Manual worksheet with 47 cases](../testing/phase-03.md). All result fields are blank. ESLint completed successfully and the Vite production build transformed 2,329 modules after the final corrections. No automated suite, browser automation, business record creation or manual workflow verification was performed by the agent.

- P03-001 · Slug field browser pattern contained unnecessary hyphen escaping. Corrected during review. Verify T04, T07 and T09.
- P03-002 · Separate queries could mix changing publication or assignment state. Public and Faculty projections now use a consistent read-only transaction. Verify T14, T25, T36 and T39.
- No unresolved runtime bug has been confirmed through execution. Admin lists paginate ten rows at a time after loading full collections. Large deployments need server pagination, bounded data projections and load review. Recheck data after other administrators make concurrent edits. Confirm approval before publishing biography text and use only appropriate local covers.
- Existing sessions, mandatory password changes, status revocation, Gmail delivery code and CSRF checks remain in place. Strict field lists, parameterized values, composite foreign keys, transactions, per-user Faculty predicates and audit events enforce scope. Administrative reset requests reuse the existing single-use token flow.
- Enrollment, payments, lesson publication, library, assessments, performance, certificates and comprehensive analytics remain deferred. Criteria are configuration only.

## 19–22. Acceptance, regression risk, Git and recommendation

- [x] Guarded development migration documented and applied. No Phase 02 table recreation.
- [x] Academic and account screens, validation, scoped dashboards, live catalogue and empty states implemented in source.
- [x] Manual worksheet, API reference and change inventory supplied.
- [ ] Exercise all positive and negative cases. Verify existing Gmail, account revocation, public routes and health checks with the running application.
- [ ] Reconcile formal traceability and obtain user acceptance.

Recheck route precedence for public Faculty versus the protected dashboard, query invalidation after edits, public empty states, account lists, reset mail and previous Phase 02 session controls. The earlier sample catalogue expectations have been superseded. Local Phase 03 work remains unstaged and uncommitted. Nothing was pushed. Review the manual results and resolve defects before a separate approval for Phase 04.
