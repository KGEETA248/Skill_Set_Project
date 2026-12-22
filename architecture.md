# Skill Set — System Architecture Document

| Document control | Details |
|---|---|
| Project | Skill Set — Tutorial & Learning Management Platform |
| Document | System Architecture |
| Version | 1.0 |
| Date | 22 December 2026 |
| Status | Proposed architecture — awaiting user approval |
| Requirements baseline | Approved Functional Requirements Document (FRD) v1.0 |
| Coverage baseline | 409 functional requirements, 34 business rules and 20 deferred enhancements |
| Planning reference | Proposed Project Implementation Plan v1.0, Phases 00–14 |
| Languages | JavaScript (ES modules), JSX, SQL, CSS |
| Deliverable | Architecture only; no application or infrastructure has been provisioned |

## 1. Purpose and scope

Skill Set is a single educational platform with a public website and three authenticated roles: Admin, Faculty and Student. The architecture must support course discovery, controlled academic administration, verified full-fee enrollment, recorded learning, a restricted digital library, assignments, quizzes and examinations, private faculty communication, certificates, support and reporting.

The approved FRD remains authoritative. This document defines how those requirements can be implemented with the selected technology stack; it does not change or replace the original requirement IDs, business rules or operational assumptions.

### 1.1 Confirmed scope and invariants

- Students self-register and verify their accounts; Admin must not create student accounts.
- Admin provisions Faculty accounts securely; no public Faculty or Admin registration. Temporary faculty credentials require a first-login password change.
- Admin owns course, subject, batch, faculty assignment, fee, central library and certificate administration.
- Only full payment of the final payable amount is supported. Verified payment automatically activates enrollment, without manual Admin approval.
- Batch management is mandatory. Allocation must respect capacity and faculty assignments.
- Learning consists of recorded video classes, subject materials and books for authorized enrolled courses only.
- Faculty can manage content, assignments and examinations only in their assigned academic scope.
- Students submit assignments and take assessments; Faculty grades submissions, requests corrections and publishes results.
- Both subject/lesson-specific doubt threads and private direct Faculty–Student chat are required.
- Certificate issuance requires configured course completion criteria, faculty recommendation and Admin approval.
- Admin may access authorized academic records and financial details; Faculty must not see students' financial transactions; students view only their own private records.
- Archiving or deactivation must preserve historical academic and payment records.
- In-app and email notifications, reviews, support, audit history and reporting are in scope.

### 1.2 Explicit exclusions

No installments, partial payments, EMI, manual enrollment approval, live classes, video conferencing, unrestricted library access or Admin-created student accounts. The 20 previously identified future enhancements remain deferred: live online classes, AI learning assistant, coding playground, coding assessments, public discussion forums, gamification, leaderboards, personalized recommendations, plagiarism detection, automatic transcription, multilingual learning, placement, mock interviews, student portfolios, internships, faculty payroll, referrals, WhatsApp notifications, public certificate verification and course wishlist.

## 2. Architecture decisions and technology stack

### 2.1 User-selected stack (fixed)

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React | Single-page web application (SPA), role dashboards and reusable components |
| Styling | Tailwind CSS | Responsive layout, design tokens, reusable styles |
| Language | JavaScript + JSX | Frontend and backend application logic; no TypeScript requirement |
| Backend runtime | Node.js | Long-running HTTP API and background processing |
| Backend framework | Express | REST API routing, middleware, authorization and application services |
| Database | PostgreSQL hosted on Neon | Relational source of truth for users, academics, finance and progress |
| IDE | Visual Studio Code | Development and debugging |
| Version control | Git | Source history, feature branches, review checkpoints |

### 2.2 Proposed supporting dependencies

Use compatible, supported stable versions when initializing the repository; record exact versions in the npm lockfile. Do not install alternative packages for the same capability without a reason. npm and Vite are proposed additions, not replacements for the selected stack.

| Area | Proposed package / approach | Purpose / activation |
|---|---|---|
| Frontend build | `vite`, `@vitejs/plugin-react` | React development server and production build |
| Styling integration | `tailwindcss`, compatible Vite integration (e.g. `@tailwindcss/vite`) | Tailwind build; follow the chosen Tailwind version's setup |
| Routing | `react-router-dom` | Public, Admin, Faculty and Student route groups |
| API / server state | `@tanstack/react-query` with native `fetch` wrapper | Request lifecycle, invalidation, caching and pagination |
| Forms | `react-hook-form`, `zod`, `@hookform/resolvers` | Forms and runtime validation; API revalidates all input |
| UI icons | `lucide-react` | Consistent icons |
| Charts | `recharts` | Dashboard and report charts |
| Dates | `date-fns` | Localized display and formatting |
| Video | Native HTML5 video; `hls.js` if HLS streaming is selected | Recorded lessons, captions and playback position |
| PDF reader | `react-pdf` and compatible PDF.js worker | Authorized PDF previews |
| Backend | `express` | REST routes and application middleware |
| Validation | `zod` | API bodies, params, query strings and environment validation |
| Database access | `pg` (node-postgres) | Parameterized SQL and reusable server-side connection pool |
| Migrations | `node-pg-migrate` | Version-controlled schema migrations; use one migration tool |
| Authentication | `express-session` + `connect-pg-simple` + `argon2` | Proposed server-side sessions in PostgreSQL and password hashing |
| Security | `helmet`, `express-rate-limit`, reviewed CSRF implementation | Headers, abuse controls, CSRF protection; shared limiter store for multi-instance production |
| CORS | `cors` only if distinct origins are necessary | Explicit allowed origins, never wildcard credentialed access |
| Environment | `dotenv` or supported Node env loading; not both | Secret/config loading on server |
| Logs | `pino`, `pino-http` | Structured, redacted logs and request correlation |
| Object storage | Provider SDK, e.g. `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` for S3-compatible storage | Private uploads, authorized temporary access |
| Email | Transactional provider SDK or `nodemailer` with SMTP | Verification, reset, notifications |
| Chat | HTTP message history + polling initially; `socket.io` / `socket.io-client` optional | Private messages; push transport if required |
| PDF generation | `pdfkit` | Invoices, receipts and certificates |
| Payment | Chosen provider's official server SDK / hosted checkout | Full payments, refunds, signed webhooks; provider pending |
| API contract | OpenAPI document; `swagger-ui-express` optional | API explorer for development |
| Developer tools | `eslint`, `prettier`, `nodemon` or Node watch mode | Consistent code and local development |
| Test tools | `vitest`, `@testing-library/react`, `supertest` (candidate tools) | Targeted automated tests if authorized; documented manual testing is mandatory |

Keep React Context limited to session/UI preferences and use React Query for API data. Avoid Redux, microservices, Redis, a separate search engine and a streaming cluster initially. Introduce them only for a demonstrated need and approval.

Managed identity (including Neon Auth) is a valid alternative to the proposed Express session solution, but must first demonstrate support for Admin-only Faculty provisioning, password-change enforcement, revocation and the approved role model. Do not add two identity systems. The architecture below assumes the proposed PostgreSQL-backed session approach unless the user chooses the managed alternative.

## 3. High-level architecture

### 3.1 Architecture style: modular monolith with three logical layers

Build one React SPA, one modular Express REST API and one Neon PostgreSQL database. A single repository contains separately runnable frontend and backend applications. Each backend business module has clear boundaries, shared authentication and cross-module service contracts. This reduces setup complexity while leaving room to separate heavy background work later.

```mermaid
flowchart TB
    subgraph Users["Users"]
        V["Public visitor"]
        A["Admin"]
        F["Faculty"]
        S["Student"]
    end
    V --> SPA
    A --> SPA
    F --> SPA
    S --> SPA
    SPA["React + Tailwind SPA<br/>Public pages and role dashboards"]
    SPA -->|"HTTPS /api/v1, session cookie"| API["Node.js + Express<br/>Modular REST API"]
    API --> AUTH["Authentication, authorization,<br/>validation and service modules"]
    AUTH -->|"TLS, server-side pg pool"| DB[("Neon PostgreSQL")]
    AUTH -->|"Authorize upload/download"| MEDIA["Private object storage /<br/>video delivery service"]
    SPA -.->|"Short-lived authorized media access"| MEDIA
    AUTH -->|"Create checkout / refund"| PAY["Payment provider (TBD)"]
    PAY -->|"Signed webhook"| API
    AUTH -->|"Durable jobs / outbox"| DB
    WORK["Background worker + scheduler"] -->|"Claim jobs / renew leases"| DB
    WORK --> MEDIA
    WORK --> EMAIL["Email provider (TBD)"]
    WORK --> PAY
```

**Important system boundaries:** React is an untrusted client. It must never connect directly to Neon or use privileged provider secrets. Express authenticates and authorizes all protected operations. Payment status from the browser is not proof of payment. Files and large video binaries belong in dedicated storage, not PostgreSQL; the database stores their metadata, ownership, access scope and object keys.

The worker may initially run as a controlled process from the same repository/deployment, but must operate independently from request completion. No scheduled work should rely solely on a browser tab or non-durable in-memory timers.

### 3.2 Request flow

```text
Browser (React) -> HTTPS route -> Express middleware -> Controller
    -> Application service -> Repository -> Neon PostgreSQL
    <- safe DTO / HTTP status / JSON response <-
```

- Middleware: request ID, security headers, auth/session, rate limit, CSRF (where applicable), input validation.
- Controller: HTTP-only duties; translate validated input and service results into API responses.
- Service: enforce policies, implement business transitions, define transaction boundaries, coordinate integrations.
- Repository: data access, parameter binding, pagination, database queries.
- Integration adapter: translate internal operations to payment, email, object storage or video provider APIs.
- Worker: consume persistent jobs and perform retriable external side effects, without creating duplicate records.
- Error middleware: consistent errors, safe client messages, server-side structured logs.

## 4. Frontend architecture

### 4.1 Route and screen inventory (top-level)

| Route group | Representative routes and screens |
|---|---|
| Public | `/`, `/about`, `/courses`, `/courses/:slug`, `/courses/:slug/demo`, `/faculty`, `/enquiry`, `/faq`, `/contact`, `/terms`, `/privacy`, `/refund-policy` |
| Auth | `/register` (Student only), `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password` |
| Admin | `/admin/dashboard`, `/admin/courses`, `/admin/subjects`, `/admin/faculty`, `/admin/students`, `/admin/enrollments`, `/admin/batches`, `/admin/library`, `/admin/payments`, `/admin/refunds`, `/admin/assignments`, `/admin/examinations`, `/admin/certificates`, `/admin/reports`, `/admin/announcements`, `/admin/reviews`, `/admin/support`, `/admin/website`, `/admin/activity`, `/admin/settings`, `/admin/profile` |
| Faculty | `/faculty/dashboard`, `/faculty/courses`, `/faculty/subjects`, `/faculty/batches`, `/faculty/students`, `/faculty/videos`, `/faculty/materials`, `/faculty/library`, `/faculty/assignments`, `/faculty/submissions`, `/faculty/examinations`, `/faculty/performance`, `/faculty/schedule`, `/faculty/doubts`, `/faculty/chat`, `/faculty/announcements`, `/faculty/notifications`, `/faculty/support`, `/faculty/profile` |
| Student | `/student/dashboard`, `/student/explore`, `/student/courses`, `/student/courses/:id/learn`, `/student/videos/:id`, `/student/materials`, `/student/library`, `/student/assignments`, `/student/submissions`, `/student/examinations`, `/student/examinations/:id/attempt`, `/student/progress`, `/student/schedule`, `/student/payments`, `/student/payment-history`, `/student/certificates`, `/student/doubts`, `/student/chat`, `/student/bookmarks`, `/student/notifications`, `/student/support`, `/student/profile` |
| System | 403, 404, maintenance/error, loading, session expired and empty states |

Route detail pages, create/edit forms, filters, pagination, result views and confirmation dialogs are derived from the approved module requirements. Public faculty profile listing and the authenticated faculty dashboard have distinct access rules. A detailed UI screen inventory and wireframes are separate design deliverables.

### 4.2 Frontend design principles

- PublicLayout and per-role DashboardLayout; responsive header, sidebar and mobile navigation. The sidebar displays only capabilities available to the current role.
- Lazy-load role/module route bundles and heavy PDF/chart/media components.
- Shared components: buttons, forms, inputs, tables, dialogs, cards, toast, empty/error/loading states, document viewer, uploader, status labels and paginated data controls.
- Fetch session using `GET /api/v1/auth/me` on app initialization. Route guards handle login, role, verification and mandatory password changes for usability; the API remains authoritative.
- React Query keys include resource/filter identity and are scoped to the active session. Clear private cache on logout, deactivation or identity change.
- Validate forms client-side for feedback and server-side for correctness; do not trust frontend roles, prices, grades or timers.
- Keep browser state limited to presentation preferences and non-sensitive drafts. Never persist credentials, private grades, chat history or session secrets in localStorage.
- Protect assessments and private views from prefetching before authorization. Do not retain answer keys in client data before authorized result publication.
- Use accessible labels, focus management, keyboard navigation, sufficient contrast, captions when provided, and meaningful progress/success/failure feedback.
- Public catalogue may use pre-rendering or SEO improvements later if needed; a React SPA remains the selected baseline.

## 5. Backend architectural modules

Each module owns its data-access and business logic. Cross-module updates use named service methods and explicit transactions, not direct calls into another module's controllers. Shared middleware, authorization policies, file services, validation and logging must be reusable.

| Module | Responsibilities | Main dependencies |
|---|---|---|
| Auth & Identity | Student registration, faculty onboarding, verification, password reset/change, sessions, optional MFA | Users, email, audit |
| Users & Profiles | Admin, Faculty, Student profiles, statuses and account management | Auth |
| Public Website | Published courses, demo lessons, faculty profiles, FAQs, enquiries, testimonials, policies | Courses, content, reviews |
| Courses & Curriculum | Course categories, fees configuration, course/subject/module/topic hierarchy, publishing, completion criteria | Users |
| Faculty & Academic Allocation | Faculty assignment to course/subject/batch, permitted student lists | Courses, users, batches |
| Batches | Schedules, capacity, transfers, allocations and lifecycle | Courses, faculty |
| Payments & Refunds | Price snapshots, checkout, verification, deduplication, refunds, receipts and invoices | Courses, enrollments, notifications |
| Enrollments | Automatic payment-based activation, validity, batch allocation and access entitlements | Payments, courses, batches |
| Media & Study Materials | Authorized video/file upload, validation, processing state, lessons, release schedules and downloads | Courses, faculty, storage |
| Digital Library | Course/subject-linked books, faculty contribution approval, reading/download rules | Media, courses, enrollments |
| Progress & Bookmarks | Lesson playback position/completion, subject/course progress, bookmarks | Enrollment, lessons, assessments |
| Assignments | Draft/publish/deadlines, scoped assignments, marks and rules | Courses, batches, faculty |
| Submissions & Evaluation | Versioned uploads, submission timestamps, corrections, grades, feedback and publication | Assignments, media, students |
| Quizzes & Examinations | Question versions, availability, attempts, timer, evaluation, published results | Courses, faculty, enrollment |
| Doubts | Subject/lesson threads, replies, attachments and resolution | Enrollments, faculty, media |
| Private Chat | Authorized conversations, messages, attachments, history, unread state | Faculty assignments, enrollment |
| Notifications & Announcements | In-app inbox, preferences, email events, announcements, reminders | All domain modules via events |
| Certificates | Eligibility computation, recommendations, approval, PDF issuance, reissue/revocation | Progress, assignments, exams, users |
| Support & Reviews | Tickets, replies, moderated course reviews and faculty feedback | Users, courses, notifications |
| Reports & Dashboards | Authorized academic/financial aggregates, filters and exports | All relevant domains (read only) |
| Administration & Audit | Website content, platform settings, activity/audit events | Admin authorization |
| Jobs & Integrations | Outbox, retries, reconciliation, file jobs, email, payment and storage adapters | Database, external providers |

## 6. Authentication and authorization

### 6.1 Proposed identity model

- One `users` identity record per account, with unique canonical email, immutable ID, role enum (`ADMIN`, `FACULTY`, `STUDENT`) and account status.
- Role-specific profile tables reference the identity. Public registration accepts no role parameter and creates only a pending Student. Admin accounts originate from an authorized one-time bootstrap process, never a public registration route or committed default credential.
- Admin creates Faculty profiles and secure one-time activation credentials/temporary passwords. Faculty verifies identity as required and must change the temporary password before academic access.
- Hash passwords with Argon2id via a maintained library; never store or log plaintext passwords. Verification/reset tokens are random, expiring, single-use and stored as hashes. Rate-limit requests and avoid account enumeration.
- Express creates a server-side session after successful login, regenerates session ID at authentication/privilege changes and stores a minimal session reference in PostgreSQL. A host-only, HttpOnly and Secure cookie (production HTTPS) carries the session ID. Use SameSite=Lax for chosen same-origin deployment, appropriate session expiry, CSRF protection and origin validation on unsafe browser requests.
- Logout destroys the server session. Deactivation, password reset and role/credential changes invalidate relevant sessions. On protected requests, revalidate account status/authorization using current records; UI-only restrictions are insufficient.
- Assess optional two-factor authentication separately; if activated, require completed challenge before a full session and protect recovery codes. An approved production security design must address Admin MFA.

### 6.2 Authorization layers

1. Authenticate the requester.
2. Check active account, verification and mandatory-password-change state.
3. Enforce required role.
4. Check resource assignment/ownership/enrollment, valid dates, publication state and permitted action.
5. Restrict every query and response DTO to the authorized scope.

| Operation | Admin | Faculty | Student |
|---|---|---|---|
| Create users | Faculty only; authorized Admin bootstrap separately | No | Self-register only |
| Course / subject / batch configuration | Manage | View assigned; lessons/topics within assignment | View own/public |
| Faculty allocation | Manage | View own | View assigned faculty |
| Recorded lessons and study materials | Manage/monitor | Assigned scope | Published, authorized scope |
| Library | Manage and approve | Contribute and view assigned courses | Enrolled-course reading; permitted downloads |
| Enrollment | Manage records, validity, allocation/cancellation | View assigned | Own, automatically activated by verified payment |
| Payment/refund | Manage and report | **Denied** | Own transactions and refund requests |
| Assignments | Monitor | Create/evaluate assigned | Submit/view own |
| Exams | Monitor | Create/evaluate assigned | Take assigned; view own published results |
| Private chat | No ordinary access to conversation contents | Assigned students only | Assigned faculty only |
| Doubts | No ordinary academic reply access | Resolve assigned | Create and view own authorized threads |
| Certificates | Approve, issue, revoke | Recommend eligible assigned students | Own issued records |
| Reports | Authorized administrative views | Assigned academic data | Own progress, results and payments |
| Platform settings | Manage | No | No |

Enforce object-level authorization against explicit IDs, including file downloads, report exports, assignment version IDs, assessment attempts and chat participant IDs. Never make permissions depend on IDs supplied by React without database verification. The complete approved role matrix in FRD §10 prevails if there is ambiguity.

## 7. PostgreSQL (Neon) data architecture

### 7.1 Database connectivity and isolation

Use one reusable `pg.Pool` per long-running API/worker process with bounded connection count, timeouts and graceful shutdown. Configure verified TLS to Neon using the connection settings compatible with the selected pg version. Do not disable certificate validation.

- `DATABASE_URL`: pooled Neon connection for normal API and worker traffic.
- `DATABASE_URL_UNPOOLED`: direct Neon connection for migrations and administrative backup/restore operations; restrict to migration tooling, not frontend configuration.
- Use a checked-out pooled client for each multi-statement transaction and release it in all success/failure paths. Do not depend on cross-transaction session-level database settings through the pooler.
- Isolate local development, staging and production using dedicated Neon branches or separate projects as appropriate to privacy and access needs. Use synthetic/approved sanitized seed data in non-production; never clone identifiable production records into uncontrolled developer environments.
- Separate application and migration credentials, limit privileges, track migration versions in Git, dry-run migration plans and test changes on an isolated database before release.
- Apply production migrations using a controlled release step, not on every server startup. Define rollback/forward-repair plans and restore rehearsals.
- Prefer portable PostgreSQL queries and migrations over experimental Neon-only APIs. Use Neon restore features according to the selected plan's verified retention and recovery capabilities.
- Select Neon region, compute size, plan, backup retention and availability targets before production deployment; these are not chosen here.

### 7.2 Logical table inventory

The following is a conceptual schema; physical DDL, exact columns and index definitions are a later approval deliverable. All table names use snake_case; primary records use UUID IDs, UTC `timestamptz` fields, appropriate foreign keys, bounded enums/checks and audited state changes.

| Domain | Proposed tables (illustrative) | Key relationships |
|---|---|---|
| Identity | users, student_profiles, faculty_profiles, sessions, verification_tokens, password_reset_tokens, mfa_credentials (if enabled) | Profiles and sessions reference users |
| Course catalog | course_categories, courses, subjects, modules, topics | Course → subjects → modules → topics |
| Teaching allocation | batches, faculty_assignments, batch_memberships, lesson_release_schedules | Faculty assignments identify course/subject and authorized batch scope |
| Enrollment | enrollments, enrollment_events, batch_reservations | Student/course access and lifecycle, batch memberships and capacity reservations |
| Finance | fee_configurations, coupons, coupon_redemptions, checkout_orders, payments, payment_events, refunds, invoices, receipts | Orders snapshot amount/currency; payments link provider transaction and enrollment |
| Files | file_assets, upload_intents | Unique object key, MIME/type, size, owner, checksum, quarantine/scan status |
| Recorded classes | lessons, lesson_videos, lesson_notes, study_materials | Lesson/topic and publishing scope; file references |
| Library | library_books, library_book_courses, library_book_subjects, library_contributions | Explicit course mapping, approval, rights and download policy |
| Learning progress | lesson_progress, progress_events, bookmarks | Per enrollment/student and lesson or book |
| Assignments | assignments, assignment_targets, assignment_attachments, submissions, submission_versions, submission_files, assignment_evaluations | Assignment → targets → student's submission → immutable versions → evaluation |
| Assessments | exams, exam_versions, questions, question_options, exam_targets, exam_attempts, attempt_answers, exam_evaluations | Versioned assessment definition; attempt references frozen version |
| Communication | doubt_threads, doubt_replies, doubt_attachments, conversations, conversation_participants, messages, message_attachments, conversation_read_states | Participants and assigned academic scope; own read state |
| Notifications | notifications, notification_preferences, announcements, announcement_targets, outbox_jobs, job_attempts | Durable notification/event handling, scoped recipients |
| Certification | certificate_templates, completion_criteria, course_completion_records, certificate_recommendations, certificates, certificate_events | Eligible enrollment, faculty recommendation, admin approval, issuance history |
| Support & feedback | support_tickets, support_replies, course_reviews, faculty_feedback, enquiries, contact_requests | Own ticket/review, admin handling and moderation |
| Administration | website_pages, faqs, platform_settings, audit_logs | Published content and append-only administrative records |

Identity, content and commerce entities require explicit ownership and scoping columns. Denormalize dashboard aggregates only when measurements justify it; avoid independent inconsistent copies of balances and academic records.

### 7.3 Core entity relationships

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : has
    USER ||--o| FACULTY_PROFILE : has
    USER ||--o{ ENROLLMENT : enrolls
    COURSE ||--o{ SUBJECT : contains
    SUBJECT ||--o{ MODULE : contains
    MODULE ||--o{ TOPIC : contains
    TOPIC ||--o{ LESSON : contains
    COURSE ||--o{ BATCH : offers
    FACULTY_PROFILE ||--o{ FACULTY_ASSIGNMENT : receives
    SUBJECT ||--o{ FACULTY_ASSIGNMENT : scopes
    BATCH ||--o{ FACULTY_ASSIGNMENT : scopes
    COURSE ||--o{ ENROLLMENT : grants
    ENROLLMENT ||--o{ BATCH_MEMBERSHIP : records
    BATCH ||--o{ BATCH_MEMBERSHIP : contains
    USER ||--o{ CHECKOUT_ORDER : places
    COURSE ||--o{ CHECKOUT_ORDER : purchases
    CHECKOUT_ORDER ||--o{ PAYMENT : attempts
    PAYMENT ||--o{ REFUND : may_receive
    PAYMENT ||--o| ENROLLMENT : activates
    COURSE ||--o{ LIBRARY_BOOK_COURSE : authorizes
    LIBRARY_BOOK ||--o{ LIBRARY_BOOK_COURSE : maps
    SUBJECT ||--o{ ASSIGNMENT : contains
    ASSIGNMENT ||--o{ SUBMISSION : receives
    ENROLLMENT ||--o{ SUBMISSION : submits
    SUBMISSION ||--o{ SUBMISSION_VERSION : versions
    SUBJECT ||--o{ EXAM : contains
    EXAM ||--o{ EXAM_ATTEMPT : receives
    ENROLLMENT ||--o{ EXAM_ATTEMPT : attempts
    ENROLLMENT ||--o{ LESSON_PROGRESS : tracks
    LESSON ||--o{ LESSON_PROGRESS : tracks
    ENROLLMENT ||--o{ CERTIFICATE : issuance_history
```

The ER diagram intentionally shows the major relationships, not every junction (for example, assessment/assignment targets and certificate events are included in the inventory). Final schema design must enforce cross-table consistency of course, subject, batch, enrollment and faculty scope.

### 7.4 Integrity, indexes and transaction rules

- Unique canonical user email; stable unique student/faculty IDs and course slugs; unique certificate numbering; one live active enrollment per student/course, with unique constraints appropriate to lifecycle statuses.
- Prevent multiple current batch memberships for one enrollment; preserve transfer history. Acquire a batch-row lock or atomic reservation update when allocating seats; enforce capacity even under concurrent checkout operations.
- Use idempotency keys for orders, verified payment events, certificate issuance and finalized submissions. Unique provider transaction identifiers and provider event identifiers prevent duplicate enrollments or receipts.
- Store monetary amounts as integer minor units plus ISO currency (or fixed precision numeric where needed). Never use floating-point arithmetic for source-of-truth money values.
- Use constraints for valid grades, mark totals, duration, attempt limits, positive prices, required fields and valid statuses. Validate related-resource checks in transactions where a simple constraint is insufficient.
- Index common filters and foreign keys: course published status/slug, user role/status, enrollment student/course/status, batch membership, content scope/publication, assignment/submission due status, exam attempt scope, messages by conversation/time, payment status/date, and unread notifications.
- Restrict destructive deletion of financial and academic records; favor explicit archive/deactivate, version records and retention controls. Cascades are only for relationships where physical deletion is intentionally appropriate.
- Use cursor or stable offset pagination for list endpoints with bounded page size. Select necessary columns, never expose secrets through generic serialization.
- Store authoritative timestamps in UTC; convert to selected display timezone at the UI. Compare deadlines, eligibility, release windows and exam expiry using server/database time.
- Use transaction isolation, lock ordering and retries for serialization/deadlock conflicts as warranted.

## 8. REST API architecture

### 8.1 Contract conventions

- All application endpoints start at `/api/v1` and return JSON except streamed or signed file downloads. Public endpoints are explicitly classified; everything else denies unauthenticated access by default.
- HTTP GET for reads, POST for creation/action, PATCH for updates; state transition actions use POST endpoints. Avoid GET requests that mutate state.
- Standard success envelope: `{ "data": ..., "meta": {...} }` for paginated responses. Errors: `{ "error": { "code": "...", "message": "...", "details": [...] }, "requestId": "..." }`.
- HTTP status conventions: 200/201/204 success, 400 invalid input, 401 unauthenticated, 403 unauthorized, 404 absent/hidden resource, 409 conflict, 422 invalid business transition, 429 rate limit, 500 unexpected error, 503 temporary unavailable.
- Validation schemas and role/resource matrix belong in OpenAPI and tests. Document supported filter/sort fields, limits, pagination, timestamps and media behavior.
- Use server-generated data transfer objects (DTOs) so private profile fields, password hashes, session data, answer keys and financial metadata are not unintentionally returned.
- Use explicit idempotency headers/keys for retryable state-changing operations; external webhook authentication is distinct from browser session authentication.

### 8.2 Representative endpoint inventory

These are proposed endpoint families, not an exhaustive API specification. Dynamic IDs are scoped and authorized on every request.

| API family | Representative endpoints | Access |
|---|---|---|
| Public catalogue | GET /public/courses, GET /public/courses/:slug, GET /public/faculty, GET /public/faqs, POST /public/enquiries, POST /public/contact | Public, published/approved data only |
| Auth | POST /auth/register, POST /auth/login, POST /auth/logout, GET /auth/me, GET /auth/csrf, POST /auth/verify-email, POST /auth/forgot-password, POST /auth/reset-password, POST /auth/change-password | Public auth flows or session as applicable |
| Profile | GET/PATCH /me/profile, POST /me/profile/avatar | Own authenticated identity |
| Courses | GET/POST /admin/courses, PATCH /admin/courses/:id, POST /admin/courses/:id/publish, POST /admin/courses/:id/archive | Admin |
| Curriculum | GET/POST /admin/courses/:id/subjects, POST /admin/subjects/:id/modules, POST /admin/modules/:id/topics | Admin |
| Faculty | GET/POST /admin/faculty, PATCH /admin/faculty/:id, POST /admin/faculty/:id/assignments, POST /admin/faculty/:id/credential-reset | Admin |
| Students | GET /admin/students, GET/PATCH /admin/students/:id, GET /faculty/students | Admin / scoped Faculty |
| Batches | GET/POST /admin/batches, PATCH /admin/batches/:id, POST /admin/enrollments/:id/allocate, POST /admin/enrollments/:id/transfer | Admin |
| Checkout | POST /student/checkout, GET /student/checkout/:id, POST /webhooks/payments/:provider | Student; signed external webhook |
| Finance | GET /student/payments, GET /student/payments/:id/receipt, GET /student/payments/:id/invoice, POST /student/payments/:id/refunds, GET /admin/payments, POST /admin/refunds/:id/approve | Owner / Admin |
| Enrollment | GET /student/enrollments, GET /admin/enrollments, POST /admin/enrollments/:id/cancel | Owner / Admin |
| Files | POST /files/upload-intents, POST /files/:id/finalize, GET /files/:id/access | Authorized resource owner/reader |
| Learning | GET/POST /faculty/lessons, PATCH /faculty/lessons/:id, POST /faculty/lessons/:id/publish, GET /student/courses/:id/lessons, GET /student/lessons/:id, PATCH /student/lessons/:id/progress | Scoped Faculty / enrolled Student |
| Study materials | GET/POST /faculty/materials, PATCH /faculty/materials/:id, GET /student/courses/:id/materials | Scoped |
| Library | GET/POST /admin/library/books, PATCH /admin/library/books/:id, POST /faculty/library/contributions, POST /admin/library/contributions/:id/approve, GET /student/library/books | Admin / scoped contributors / enrolled Student |
| Assignments | GET/POST /faculty/assignments, PATCH /faculty/assignments/:id, POST /faculty/assignments/:id/publish, GET /student/assignments | Scoped |
| Submissions | PUT /student/assignments/:id/submission/draft, POST /student/assignments/:id/submit, GET /faculty/assignments/:id/submissions, POST /faculty/submissions/:id/evaluate, POST /faculty/submissions/:id/request-correction, POST /faculty/submissions/:id/publish-result | Scoped |
| Assessments | GET/POST /faculty/exams, POST /faculty/exams/:id/publish, GET /student/exams, POST /student/exams/:id/attempts, PUT /student/attempts/:id/answers, POST /student/attempts/:id/submit, POST /faculty/attempts/:id/evaluate, POST /faculty/exams/:id/publish-results | Scoped |
| Doubts | GET/POST /student/doubts, GET /faculty/doubts, POST /doubts/:id/replies, POST /faculty/doubts/:id/resolve | Participants only |
| Chat | GET/POST /chat/conversations, GET/POST /chat/conversations/:id/messages, PATCH /chat/conversations/:id/read | Authorized participants only |
| Notifications | GET /notifications, PATCH /notifications/:id/read, GET/PATCH /me/notification-preferences | Own session |
| Announcements | POST /admin/announcements, POST /faculty/announcements, GET /announcements | Role- and audience-scoped |
| Progress | GET /student/progress, GET /faculty/performance, GET /admin/academic-summary, GET/POST /student/bookmarks | Role scope |
| Certificates | GET /student/certificates, POST /faculty/completion-recommendations, GET /admin/certificates/eligible, POST /admin/certificates/issue, POST /admin/certificates/:id/revoke, GET /student/certificates/:id/download | Scoped |
| Support & feedback | GET/POST /support/tickets, POST /support/tickets/:id/replies, POST /student/reviews, POST /student/faculty-feedback, PATCH /admin/reviews/:id | Own / authorized Admin |
| Dashboards / reports | GET /admin/dashboard, GET /faculty/dashboard, GET /student/dashboard, GET /admin/reports/:type, GET /faculty/reports/:type, POST /reports/:type/exports | Scope and export policy |
| Administration | GET/PATCH /admin/settings, GET /admin/audit-logs, GET/PATCH /admin/website/pages/:id, POST /admin/faqs | Admin |
| Health | GET /health/live, GET /health/ready | Minimal status; no secrets/internal details |

Define rate limits, detailed routes for each status transition, schemas, error codes and permissions in the separate API specification before implementing the respective modules.

## 9. Critical workflows

### 9.1 Full-fee payment, automatic enrollment and batch allocation

```mermaid
sequenceDiagram
    actor S as Student
    participant R as React
    participant E as Express
    participant D as PostgreSQL
    participant P as Payment Provider
    S->>R: Select course and checkout
    R->>E: Request checkout (course and coupon)
    E->>D: Validate eligibility, price, capacity and reserve seat
    E->>D: Persist order and final payable amount
    E->>P: Create payment session (idempotent)
    P-->>E: Checkout session details
    E-->>R: Authorized hosted checkout session
    S->>P: Pay full fee
    P->>E: Signed payment webhook
    E->>E: Verify signature, transaction, amount and currency
    E->>D: Deduplicate event; atomically record payment, activate enrollment, preserve reservation, issue document records and enqueue jobs
    E-->>P: Acknowledge durable outcome
    R->>E: Query verified checkout/enrollment status
    E-->>R: Active enrollment and batch allocation status
```

**Design details:**
1. The server calculates the authoritative amount after approved coupon rules and stores an immutable price snapshot. Never trust a client amount. Prefer provider-hosted checkout so Skill Set does not collect or store card credentials.
2. Before taking payment, confirm a suitable batch has reservable capacity. A seat reservation is a proposed implementation safeguard, not a change to the approved Admin batch-allocation responsibility. Admin later assigns the student to an eligible batch within reserved capacity; preserve the seat until assignment or authorized cancellation. If no suitable capacity exists, do not start checkout.
3. Keep provider API calls outside long-lived database transactions; persist a local order first and use stable provider idempotency keys. Reconcile orders if a remote call succeeds but the local response is lost.
4. Verify webhooks using the provider's raw-body signature procedure, authenticate event origin, check order identity, captured/settled status, amount and currency against the server order. The frontend success screen alone does not unlock access.
5. The transaction records unique provider event and successful payment, activates enrollment automatically, records batch reservation, creates invoice/receipt records and enqueues document generation, notification and reconciliation jobs. Repeated events return the durable prior outcome.
6. Immediate course-level authorized content is available after verified payment when published and valid; batch-specific content and interactions require an actual matching batch membership. Admin manages allocation; no second enrollment approval.
7. Handle pending/failed payment, retries, abandoned attempts, expired reservations, webhook delays, out-of-order events, refunds and payment-provider downtime. Reconcile ambiguous orders against provider state before releasing reserved capacity or opening a replacement order; if unexpected late verified payment cannot be allocated, activate the paid enrollment, flag capacity exception for urgent Admin resolution and follow approved refund policy. Do not invent a success state, duplicate access or silently retain an unresolvable fee.
8. Refund request and approval require explicit policy checks and audit history. External refund calls are idempotent and reconciled. Verified processed refund changes enrollment access according to the approved policy while preserving payment and academic history.

Confirm reservation expiry, how paid students are assigned to alternative batches, course access while allocation is pending, refund timing and currency before Phase 04. Payment provider remains pending (e.g. Razorpay or Stripe after regional, method and account compatibility review).

### 9.2 Recorded video and private document delivery

```mermaid
sequenceDiagram
    actor F as Assigned Faculty
    participant X as Express
    participant O as Private Storage
    participant W as Worker or Media Service
    participant D as PostgreSQL
    actor S as Enrolled Student
    F->>X: Create upload intent
    X->>D: Validate ownership and create pending asset
    X-->>F: Restricted upload URL
    F->>O: Upload file directly
    F->>X: Finalize upload
    X->>O: Verify stored object metadata
    X->>D: Record processing/quarantine state
    W->>O: Scan and process asset
    W->>D: Mark asset ready or rejected
    F->>X: Publish authorized lesson
    S->>X: Request lesson and media access
    X->>D: Verify account, enrollment, scope and release state
    X-->>S: Short-lived authorized playback/access grant
    S->>O: Stream/download according to authorization
```

- Use private object storage for books, videos, materials, submissions, attachments, profile files and generated PDFs. A streaming provider with signed playback/HLS is recommended for large recorded classes; provider choice depends on budget and region. Private object storage alone does not automatically supply adaptive transcoding.
- Allowlisted MIME/extension, file signature checks, filename sanitization, size caps, malware scanning and a quarantine-to-ready transition. Use non-predictable, server-generated object keys. Do not publish an unscanned or failed asset. Treat user filenames and stored documents as untrusted.
- Use scoped, expiring upload grants and confirm stored object size/type against the intent; support multipart uploads for large videos as required by provider capabilities. Uploads do not flow through JSON or into the database.
- Protect all access endpoints with resource policy checks. Use short-lived signed URLs/tokens scoped to the asset and operation; support HLS segment/range delivery or file proxy where required. Never make the protected storage bucket public.
- Book central-library contributions require Admin approval; Faculty can publish assigned subject study materials independently according to role rules.
- Store video position and completion separately from the file, throttle progress updates, and calculate course progress from required content. Lesson watch time is participation tracking, not evidence of live attendance.
- Verify copyright/usage rights at content upload. Online viewing and download settings can control platform access but cannot guarantee prevention of screenshots or copying; expired signed grants may retain access until their short expiry. For strict immediate revocation, evaluate an authenticated proxy or a revocable playback service.
- Define max file sizes, supported formats, media retention, captions and storage lifecycle before implementation.

### 9.3 Assignment lifecycle

1. Faculty creates an assignment version scoped to a course, subject and eligible batch/student targets; validates instructions, maximum marks, deadlines, late and resubmission rules.
2. Publishing freezes the applicable assignment instructions/rules for existing submissions or records auditable revisions. Notify only eligible students.
3. Student saves drafts and uploads authorized files. Server checks enrollment, target membership, accepted asset state and server-side deadline on final submission.
4. Final submission creates an immutable version, submission timestamp and confirmation; duplicate retry returns the same outcome.
5. Faculty reviews authorized submissions, records marks bounded by maximum mark, feedback and optional correction request. On corrections, new versions preserve history; evaluate the latest valid version.
6. Published evaluation is visible to that student only; Admin monitors authorized academic records. Notify student and recompute progress/eligibility.
7. Model draft, submitted, under review, correction required, resubmitted and evaluated states; enforce allowed transitions. A failed file validation must not falsely report submission.

### 9.4 Quiz and examination lifecycle

1. Faculty creates objective and descriptive questions with marks, passing threshold, schedule, duration and attempt limits. Publishing creates a frozen assessment version including answer keys and grading rules.
2. Student requests an attempt; inside a transaction verify entitlement, target, schedule and remaining attempts. Record start time and authoritative expiry (minimum of attempt duration and configured closing time). Do not deliver correct answers to the active examination client.
3. React displays a countdown calculated from server time and persists answers through versioned, authorized save operations. Server validates all saves and finalizes expiry without relying on the browser clock; rejoining resumes the same attempt with remaining time.
4. Manual submit and expiry processing share an idempotent finalization action. Only answers accepted before expiry are considered; define retry/concurrency handling and interruption policy.
5. Auto-grade objective answers; Faculty manually grades descriptive answers. Publish final result only after required evaluation completes.
6. Student views own published score, pass/fail, history and correct answers only if allowed. Retakes follow frozen or explicitly updated attempt policy. Completion logic consumes approved final assessment results.

### 9.5 Doubts and direct chat

Doubt threads are tied to an enrolled subject/lesson and assigned Faculty. Use open, answered, resolved and reopened states with scoped replies, attachments and notifications. Private chat is a separate conversation model limited to an authorized Student–Faculty relationship. Verify participant and active relationship at creation and message access; messages cannot be redirected by arbitrary user IDs. Persist before acknowledging delivery, support idempotent sends, paginated history and per-participant unread state. Start with bounded polling while the chat is open; if near-instant delivery is approved, use Socket.IO with authenticated connections, server-derived rooms, and a shared adapter if multiple instances are deployed. Polling and push both use the same authorization and durable message store.

Direct chat is not a public student-to-student forum. Access after faculty reassignment, completion or expiry must follow an approved retention/read-only policy; immediate sending privileges should end when the relationship no longer authorizes them. Admin support access does not grant ordinary access to private chats.

### 9.6 Course completion and certificate issuance

Compute eligibility from course-specific, versioned criteria: required lessons, assignments and examinations (including passing criteria); show exact unmet requirements. Faculty recommends only eligible assigned students. Admin approves only after revalidating eligibility; atomically create one active issuance record per course completion, unique certificate number and a PDF-generation job. Store generated certificates privately, make them downloadable by the owner and record reissue/revocation with reasons. Certificate history must persist even if access to course content expires; account deactivation remains authoritative. Public certificate verification stays out of scope.

### 9.7 Notifications, support and asynchronous jobs

Use a PostgreSQL transactional outbox/jobs table so important business writes and notification/job records commit together. A separate polling worker claims work with row locks/leases, handles bounded retries/backoff, visibility timeouts, dead-letter/failure state and idempotent side effects. Persist scheduled reminders, video releases, exam expirations, document generation and payment reconciliation and recover after restart. Maintain recipient and event IDs, record delivery results without storing unnecessary email contents; use email provider webhooks if applicable. Prevent duplicates across retry and horizontally scaled workers. Notifications, dashboard counters and reports must derive from durable authorized data.

Email verification and password reset are needed in Phase 02. Core outbox/worker can be introduced earlier than Phase 10; Phase 10 completes general notifications, announcements and support. Honor preferences for optional communications while preserving required account/payment/security notices.

## 10. Repository and folder structure

Proposed npm workspaces monorepo (JavaScript/JSX; not a multi-service system). Use feature-oriented frontend folders and domain modules on the backend.

```text
skill-set/
├── architecture.md
├── README.md
├── package.json                 # npm workspaces + common scripts
├── package-lock.json
├── .gitignore
├── .editorconfig
├── .nvmrc                       # supported Node LTS, chosen in Phase 00
├── .vscode/
│   ├── extensions.json          # suggested tools
│   └── launch.json              # local debugging, no secrets
├── docs/
│   ├── requirements/
│   │   ├── FRD-v1.0.md
│   │   ├── PRD-v1.0.md
│   │   ├── business-rules.md
│   │   └── requirements-traceability.md
│   ├── api/
│   │   └── openapi.yaml
│   ├── design/
│   ├── database/
│   ├── adr/                     # architecture decision records
│   ├── testing/
│   ├── phase-reports/
│   └── deployment/
├── frontend/
│   ├── package.json
│   ├── index.html
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── .env.example
│   ├── public/                  # non-sensitive static assets
│   ├── src/
│   │   ├── main.jsx
│   │   ├── app/
│   │   │   ├── App.jsx
│   │   │   ├── router.jsx
│   │   │   ├── providers.jsx
│   │   │   └── queryClient.js
│   │   ├── assets/
│   │   ├── styles/
│   │   │   └── index.css
│   │   ├── layouts/
│   │   │   ├── PublicLayout.jsx
│   │   │   ├── AdminLayout.jsx
│   │   │   ├── FacultyLayout.jsx
│   │   │   └── StudentLayout.jsx
│   │   ├── routes/
│   │   │   ├── RequireAuth.jsx
│   │   │   ├── RequireRole.jsx
│   │   │   └── RequirePasswordChange.jsx
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── navigation/
│   │   │   ├── forms/
│   │   │   ├── tables/
│   │   │   ├── feedback/
│   │   │   └── media/
│   │   ├── features/
│   │   │   ├── public/
│   │   │   ├── auth/
│   │   │   ├── profile/
│   │   │   ├── admin/
│   │   │   ├── faculty/
│   │   │   ├── student/
│   │   │   ├── courses/
│   │   │   ├── enrollments/
│   │   │   ├── payments/
│   │   │   ├── learning/
│   │   │   ├── library/
│   │   │   ├── assignments/
│   │   │   ├── examinations/
│   │   │   ├── progress/
│   │   │   ├── doubts/
│   │   │   ├── chat/
│   │   │   ├── notifications/
│   │   │   ├── certificates/
│   │   │   ├── reports/
│   │   │   └── support/
│   │   ├── api/
│   │   │   └── httpClient.js
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── utils/
│   │   └── constants/
│   └── tests/
├── backend/
│   ├── package.json
│   ├── eslint.config.js
│   ├── .env.example
│   ├── src/
│   │   ├── app.js               # Express configuration; testable without listening
│   │   ├── server.js            # process startup/shutdown
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   └── database.js
│   │   ├── routes/
│   │   │   └── index.js         # mounts /api/v1 modules
│   │   ├── middleware/
│   │   │   ├── authenticate.js
│   │   │   ├── authorize.js
│   │   │   ├── csrf.js
│   │   │   ├── validate.js
│   │   │   ├── rateLimit.js
│   │   │   ├── requestId.js
│   │   │   ├── notFound.js
│   │   │   └── errorHandler.js
│   │   ├── policies/            # reusable row/object authorization
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── public/
│   │   │   ├── courses/
│   │   │   ├── faculty/
│   │   │   ├── batches/
│   │   │   ├── enrollments/
│   │   │   ├── payments/
│   │   │   ├── files/
│   │   │   ├── learning/
│   │   │   ├── library/
│   │   │   ├── assignments/
│   │   │   ├── submissions/
│   │   │   ├── examinations/
│   │   │   ├── progress/
│   │   │   ├── doubts/
│   │   │   ├── chat/
│   │   │   ├── notifications/
│   │   │   ├── announcements/
│   │   │   ├── certificates/
│   │   │   ├── support/
│   │   │   ├── reviews/
│   │   │   ├── reports/
│   │   │   └── administration/
│   │   ├── integrations/
│   │   │   ├── payment/
│   │   │   ├── storage/
│   │   │   ├── video/
│   │   │   ├── email/
│   │   │   └── documents/
│   │   ├── jobs/
│   │   │   ├── worker.js
│   │   │   ├── scheduler.js
│   │   │   └── handlers/
│   │   ├── db/
│   │   │   ├── migrations/
│   │   │   ├── seeds/
│   │   │   └── transaction.js
│   │   ├── common/
│   │   │   ├── errors/
│   │   │   ├── logger/
│   │   │   ├── validation/
│   │   │   └── utils/
│   │   └── constants/
│   ├── scripts/
│   │   └── bootstrap-admin.js
│   └── tests/
└── packages/
    └── shared/                  # optional pure JS enums/schemas and DTO helpers
        ├── package.json
        └── src/
```

For each substantial feature, adopt files like `assignment.routes.js`, `assignment.controller.js`, `assignment.service.js`, `assignment.repository.js`, `assignment.schema.js` and `assignment.policy.js` (where module-specific policies are needed). Frontend feature folders contain `pages/`, `components/`, `hooks/`, `api.js` and `schemas.js` as necessary. Use singular/plural naming consistently. Shared code must not import server-side secrets or database logic into the client bundle.

This is a planned structure, not a requirement to generate hundreds of empty files in Phase 00. Implement files when their phase needs them. A complete file-level blueprint will be produced before code generation. Do not create backend business tables or claim modules are complete in foundation setup.

## 11. Configuration and deployment

### 11.1 Environment templates

Frontend `frontend/.env.example` (public values only):

```dotenv
VITE_APP_NAME="Skill Set"
VITE_API_BASE_URL=/api/v1
```

Backend `backend/.env.example` (placeholders; do not use as production secrets):

```dotenv
NODE_ENV=development
PORT=5000
APP_ORIGIN=http://localhost:5173
DATABASE_URL=
DATABASE_URL_UNPOOLED=
SESSION_SECRET=
SESSION_COOKIE_NAME=skillset_session

PAYMENT_PROVIDER=
PAYMENT_PUBLIC_KEY=
PAYMENT_SECRET_KEY=
PAYMENT_WEBHOOK_SECRET=

STORAGE_PROVIDER=
STORAGE_ENDPOINT=
STORAGE_REGION=
STORAGE_BUCKET=
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
VIDEO_PROVIDER=
VIDEO_API_SECRET=

EMAIL_PROVIDER=
EMAIL_API_KEY=
MAIL_FROM=
LOG_LEVEL=info
```

Names for provider-specific credentials are illustrative; adapt to the approved SDK without duplicate or unused variables. Only the backend supplies explicitly public checkout keys to the frontend when required. Never prefix secrets with `VITE_` or expose them through client build/runtime config. Validate required variables at boot per enabled module/environment, fail safely for missing real integrations and retain placeholders only in `.env.example`. Use a protected secret store for deployed environments.

### 11.2 Local development topology

- VS Code opens the repo root; Node compatible LTS and npm installed, Git initialized and working.
- Vite development server typically at `localhost:5173`; Express typically at `localhost:5000`. Use Vite proxy for `/api/v1` to preserve same-origin browser requests. Browser uses the SPA origin, not Neon.
- Connect API/worker to a development Neon branch. Use sandbox provider environments; never perform real payments or send production notifications in development.
- Proposed root scripts: `npm run dev` (both apps), `npm run dev:frontend`, `npm run dev:backend`, `npm run worker`, `npm run build`, `npm run lint`, `npm run db:migrate` and `npm run db:seed:dev`. Add exact scripts during Phase 00; these are not executable until created.
- Use a separate worker process for job testing. Do not run schema migrations from frontend tooling.

### 11.3 Recommended production topology

```text
Internet
  -> HTTPS domain / reverse proxy / CDN
       -> / and SPA routes: static Vite build (history fallback)
       -> /api/v1/*: persistent Node.js Express service
       -> optional /socket.io/*: authenticated realtime traffic
            -> Neon PostgreSQL via TLS
            -> external payment/email/media providers
       -> separately running worker/scheduler: Neon + provider APIs
Browser -> signed protected media endpoint/CDN (no publicly readable objects)
Payment provider -> HTTPS /api/v1/webhooks/payments/<provider>
```

Use a same-origin public domain by default, either Express serving built assets behind a reverse proxy or a static frontend host with secure proxy routing to the API. This simplifies session cookies and CSRF. Serve API routes before SPA fallback; unknown API endpoints must return JSON 404, not HTML. If separate origins are approved later, design explicit credentialed CORS, cookie domain/SameSite and CSRF rules. Restrict reverse-proxy trust to the actual deployment topology.

Persistent API and worker hosting, static/CDN host (if separate), domain, region and vendor are pending. Deploy close to the selected Neon region, use HTTPS certificates, health checks, structured logs, safe rolling updates and controlled migrations. A serverless-only host must not be assumed capable of persistent workers or WebSockets; if chosen, adapt scheduler/job execution and chat transport without changing the approved features.

## 12. Security, privacy and reliability requirements

| Risk | Architectural control |
|---|---|
| Broken access control | Deny by default, authenticated role + resource predicates, cross-user/cross-course negative tests |
| Account compromise | Argon2id hashing, secure expiring/reset credentials, verified email, session rotation/revocation, login throttling, optional MFA design |
| CSRF | SameSite secure session cookie plus explicit CSRF token/origin checks for state-changing browser requests; signed provider webhook exception |
| SQL injection | pg parameterized queries and allowlisted order/filter inputs; never concatenate raw user input |
| XSS and content injection | React escaping, sanitize allowed rich text, CSP/security headers, no unsafe HTML rendering; safe PDF/attachment handling |
| File abuse | Private storage, upload constraints, scanning/quarantine, scoped grants, safe file disposition and no executing uploaded code |
| Payment mistakes | Provider verification, amount/currency matching, idempotency, transactionality, reconciliation, audit and financial record access restrictions |
| Examination manipulation | Server-controlled expiry, frozen questions/rules, attempt ownership, answer-key isolation and audit |
| Unauthorized chat | Participant validation at every history/send/attachment/push operation |
| Privacy | Data minimization, scoped DTOs/exports, record retention rules, restricted support/audit access, controlled deletion/pseudonymization where permitted |
| Availability | Bounded DB pool/timeouts, retries with jitter for safe operations, persistent jobs, provider timeout handling, health checks |
| Data loss | Tested migrations and restore procedures; database and media backup/retention plans; reconcile database/object metadata |
| Secret exposure | Git exclusions, protected env/secret store, no client secrets, logging redaction, secret rotation and dependency review |

Audit events include who, when, action, target, result and request/correlation ID, with safe before/after summaries where appropriate (no plaintext credentials, card data or unrestricted private contents). Admin access to reports, refunds, changes and issuance is auditable. Faculty/student activity records are scoped and retained according to approved purpose.

Use secure development and release review, dependency vulnerability scanning and threat modeling for payments, authentication, files and exams. Actual compliance, policy wording, privacy obligations for learners (including age considerations), retention, and refund requirements must be reviewed for the intended jurisdiction before launch; this document is not a compliance certification.

### 12.1 Non-functional requirements (provisional)

| Dimension | Architecture approach | Acceptance measurement |
|---|---|---|
| Performance | Pagination, indexes, efficient projections, lazy loading, private media CDN | Agree p95 API latency and page-load targets under defined workload |
| Scalability | Modular API, stateless instances using shared sessions/storage, independent workers | Agree concurrent students, simultaneous exams, chat activity and video traffic |
| Availability | Health checks, timeouts, dependency failure handling and graceful shutdown | Agree uptime/SLO and monitoring escalation |
| Recovery | Database restore and separate media recovery, restore runbook | Agree RPO/RTO, retention and restoration drill |
| Accessibility | Keyboard navigation, labels, contrast, captions when available | Agree accessibility target and manual checks |
| Maintainability | Domain boundaries, conventions, tests, migrations, documented contracts | Phase review, lint/build and regression checks |
| Cost | Right-size database and video bandwidth; budget per environment | Agree monthly budget and alert thresholds |

Do not promise performance, security, uptime or backup capabilities that have not been implemented and tested. Start with the simplest system matching current capacity; add caching/queue systems or split services only from measured demand.

## 13. Git, code quality and environment safeguards

- Initialize Git at repo root once; use `main` for approved stable work and `phase/00-foundation`, `phase/01-public-website` etc. for implementation. Review status and existing files before edits, use small descriptive commits, protect main and avoid force push, hard reset or destructive migrations without approval.
- Track source, migrations, safe seeds, `.env.example`, lockfile and documentation. Ignore all actual `.env` / secret files, `.neon` local identity config, `node_modules`, builds, logs, coverage, temporary uploads, generated private artifacts and editor/user-specific files. Verify no credential is staged before commit.
- Use JavaScript ES modules, consistent naming, narrow functions, centralized errors and domain-level policies. ESLint and Prettier rules agreed during foundation setup. Use npm lockfile and repeatable `npm ci` in release environments.
- Version API contracts and migrations. Separate build/lint/test reports; never claim a test ran if it did not. Document setup, commands, new/modified/removed files and blockers after each phase.
- Use separate development data, test accounts and sandbox payment mode. No production credentials or student records in version control, screenshots or example data.
- Maintain ADRs for major decisions and change requests against the approved FRD. No phase advancement until review and explicit approval.

## 14. Implementation roadmap and requirements traceability

The following extends the previously proposed Phase 00 through Phase 14 plan with architecture dependencies. Feature IDs remain unchanged. Detailed requirement-by-requirement RTM (all 409 IDs and 34 rules) and exact acceptance tests are separate required planning deliverables.

| Phase | Module and architecture deliverables | Gate / dependency |
|---|---|---|
| 00 | Repo, npm workspaces, React/Vite/Tailwind and Express skeleton, env templates, Neon connectivity readiness, Git, logging/health baseline and docs | Approved architecture and provider-independent readiness; no fake connectivity |
| 01 | Public SPA layout, catalogue, details, faculty page, public forms, demo and policy screens | Standalone fixtures only if clearly marked; replace fixtures with actual APIs in dependent phases |
| 02 | Auth, identity, sessions, registration, verification/reset, Admin bootstrap, Faculty credential onboarding, route guards, email/early outbox | Security and role-negative checks before protected modules |
| 03 | Course/subject/catalogue, faculty and student admin, batch capacity, publication, public data wiring | FRD academic hierarchy and accessible catalogue verified |
| 04 | Provider adapter, checkout, payment events, enrollment activation, reservations/allocation, refunds and financial docs | Provider sandbox, duplicate/pending/fail success cases, no access before verification |
| 05 | Asset service, private recorded classes, materials, scheduling, video viewer and progress | Active authorized enrollment, selected media/provider and safe upload |
| 06 | Library contributions, approval, course mapping, authorized PDF read/download, bookmarks | Asset security and enrolled-course restriction |
| 07 | Assignments, drafts, target rules, upload/submission versions, evaluations, feedback | Course/batch scope, file validation, deadlines |
| 08 | Assessments, frozen version, attempts, timers, grading, result publication | Eligibility, server-clock expiry and answer-key tests |
| 09 | Subject doubts and direct private chat, attachments/read state | Authorized assignment/enrollment and privacy checks |
| 10 | Finish notifications, reminders, announcements, support, reviews, settings and public content administration | Durable event jobs integrated from earlier modules |
| 11 | Completion calculation, faculty recommendation, Admin approval, certificate PDF and records | Progress, assignments, exam results integrated |
| 12 | Real dashboards, financial/academic reports, exports and audit presentation | Correct scoped queries and verified aggregates |
| 13 | Whole-platform integration, requirement/rule audit, manual QA/regression and bug closure | All required modules complete, no unresolved critical/high defects |
| 14 | Production readiness, deployment, secrets, backups/recovery, monitoring, handover | Explicit release approval and verified critical workflows |

### 14.1 Functional domain coverage map

| Approved requirement groups | Primary phases |
|---|---|
| PUB-01–PUB-13 public website (registration/login in 02, actual course/demo data and related integrations in 03–05, website content/reviews in 10) | 01, 02, 03, 05, 10 |
| ADM-001–ADM-010 dashboards | 12 |
| ADM-011–ADM-048 course, faculty, student management | 02, 03 (learning/academic progress data finalized in 05–08, 12) |
| ADM-049–ADM-066 enrollment and batch management | 03, 04 |
| ADM-067–ADM-077 library | 06 |
| ADM-078–ADM-090 fees and payments | 04, 12 |
| ADM-091–ADM-099 academic monitoring | 05, 07, 08, 12 |
| ADM-100–ADM-108 certificates | 11 |
| ADM-109–ADM-119 reporting | 12 |
| ADM-120–ADM-128 communication, administration, settings/audit | 10, 12 |
| FAC-001–FAC-010 dashboard | 12 |
| FAC-011–FAC-029 academic assignment/recordings | 03, 05 |
| FAC-030–FAC-040 study materials/library | 05, 06 |
| FAC-041–FAC-065 assignment lifecycle | 07 |
| FAC-066–FAC-080 assessments | 08 |
| FAC-081–FAC-088 student performance and certificate recommendation | 03, 05, 07, 08, 11, 12 |
| FAC-089–FAC-101 doubts and direct chat | 09 |
| FAC-102–FAC-106 announcements/schedules/support | 05, 10 |
| STU-001–STU-008 registration | 02 |
| STU-009–STU-018 dashboard | 12 |
| STU-019–STU-032 discovery/enrollment | 01, 03, 04, 05 |
| STU-033–STU-044 video learning | 05 |
| STU-045–STU-054 library/study materials | 05, 06 |
| STU-055–STU-069 assignment submissions | 07 |
| STU-070–STU-081 quizzes/exams | 08 |
| STU-082–STU-094 fee payment | 04 |
| STU-095–STU-102 progress | 05, 07, 08, 12 |
| STU-103–STU-108 certificates | 11 |
| STU-109–STU-122 doubts/chat | 09 |
| STU-123–STU-132 notifications/support/feedback | 10 |
| COM-001–COM-030 shared platform requirements | 00–14 (cross-cutting; authentication in 02, notifications in 10, activity in 12) |
| BR-01–BR-34 mandatory business rules | All relevant phases; full audit in 13 |

Coverage map is by module range, not evidence that any requirement is implemented or tested. The complete RTM must assign an owner, implementation path, business rules and verification criteria to every requirement. Feature ordering may be refined with user approval to ensure real integration dependencies are satisfied.

## 15. Validation and manual testing strategy

Follow phase-by-phase prompts, generate manual test instructions, let the user review each phase and return a completion report. Automated testing scope is a separate approval choice; if skipped, report it as not run and retain appropriate manual and security validation. Do not represent manual tests as passed before they are performed.

### 15.1 Minimum critical acceptance scenarios

| Scenario | Expected result |
|---|---|
| Student self-registers; attempts to choose Admin/Faculty role | Only Student created; unsupported privilege denied |
| Faculty created by Admin, logs in with temporary credential | Password change required; no academic actions until complete |
| Deactivated account uses old session | Session invalidated / protected access denied |
| Faculty requests another course's student or payment records | Denied, no private data returned |
| Student changes resource ID to another student's payment or submission | Denied, including direct API/download route |
| Full course payment verified and webhook delivered twice | Exactly one successful enrollment, consistent payment records and eventual receipt |
| Payment pending, failed or mismatched amount | No paid course access; accurate status |
| Concurrent checkout competes for last seat | Capacity reservation prevents ordinary overbooking; exceptional events are reconciled |
| Student accesses book/video of unenrolled course or unpublished lesson | Denied, even when ID is known |
| Unauthorized/oversized/unsafe uploaded file | Rejected or quarantined, never published |
| Assignment submitted on time, late, corrected/resubmitted | Valid server rule enforcement; versions and history preserved |
| Exam timer expires when browser closed | Server finalizes from saved answers; no post-expiry writes |
| Correct answers before result release | Not exposed by API or client |
| Faculty chat requests unrelated student/attachment | Denied |
| Certificate requested by ineligible student | Not issued; legitimate completed course follows recommendation and approval |
| Email job fails then recovers | Retried durably, no lost business event |
| Refund processed and course access changes | Matches approved policy and preserves audit/academic/financial history |
| Report export and notifications | Recipient/role scoping and accurate totals; no unrelated sensitive data |
| Mobile and desktop | Accessible navigation, forms, recorded player, tables and error states work |
| Database / provider temporary outage | Clear failure/pending state; retry/reconciliation without fabricated completion |

At every phase provide requirement IDs, prerequisites and test users, startup commands, navigation steps, expected results, negative tests, known bug IDs and status, manual/automated verification truthfully separated, file change inventory, Git checkpoint and outstanding blockers. Critical/high bugs in the current phase block approval. Perform authorized security review, migration/restore validation and production smoke checks before launch.

## 16. Architecture decisions awaiting confirmation

The specified primary stack is fixed. The following choices are recommendations or open implementation decisions, not independently approved technologies or new FRD features.

| ID | Decision | Recommendation / action before implementation |
|---|---|---|
| ADR-001 | Application structure | Approve single React SPA, modular Express monolith and npm monorepo |
| ADR-002 | SQL access/migrations | Approve pg + node-pg-migrate; versioned SQL and Neon pooled/direct URLs |
| ADR-003 | Authentication | Approve Express PostgreSQL-backed sessions/Argon2id or evaluate managed identity instead; design optional MFA |
| ADR-004 | Frontend supporting libraries | Approve Vite, Router, React Query, React Hook Form/Zod and Tailwind integration |
| ADR-005 | Payment provider | Select compatible provider, currency, supported methods, webhooks, refund and reconciliation rules |
| ADR-006 | Private storage/video | Select object storage and video delivery/transcoding plan, regions, rights, file size/type and retention |
| ADR-007 | Email provider | Select transactional email/SMTP, verified sending domain and sandbox/test method |
| ADR-008 | Chat delivery | Approve polling first or push-based real-time delivery; approve history access after relationship ends |
| ADR-009 | Hosting | Select API/worker and frontend hosting, domain, HTTPS, deployment model and CI/release process |
| ADR-010 | Neon setup | Select project/region/plan, dev/staging/prod isolation, resource and restore settings |
| ADR-011 | Batch allocation | Confirm pre-payment reservation, expiry, capacity exception handling and batch-specific content timing |
| ADR-012 | Non-functional targets | Confirm user/traffic/video estimates, availability, RPO/RTO, performance, budget, privacy and retention |
| ADR-013 | Testing | Confirm manual review process and scope of authorized automated tests |
| ADR-014 | Academic policy | Confirm exact completion thresholds, exam interruption rules, late/resubmission policy and course validity rules (configurable per approved roles) |

## 17. Architecture approval and next steps

This architecture is ready for review; neither code nor remote service provisioning has begun.

Before Phase 00, approve the architecture, finalize the PRD/complete requirements traceability matrix, confirm detailed UI screen inventory and database/API design at the appropriate planning stage, resolve decisions needed for foundation, and obtain only the credentials required at each implementation phase. Integration-specific providers can remain pending until their dependency phase, but no feature must rely on a fake production integration.

Acceptance checkpoint:
- [ ] Selected React/Tailwind/JavaScript + Node/Express + Neon PostgreSQL stack preserved.
- [ ] Modular monolith, role layouts, module boundaries and repository structure approved.
- [ ] Database and API architecture accepted as logical blueprints; detailed design still required.
- [ ] Auth/session approach and authorization rules approved.
- [ ] Payment/media/email integrations and deferred provider choices understood.
- [ ] 409 requirements and 34 approved rules remain scope baseline; full RTM required.
- [ ] Phase gates, verification strategy and production readiness safeguards approved.

Once accepted, use this file at the project root, produce the remaining planning documents, and issue the Phase 00 implementation prompt only when explicitly requested. Do not advance to another phase without the user's review.

## 18. Technical reference notes

Official references consulted for architecture-level claims (22 December 2026):

- [Neon: connection pooling](https://neon.com/docs/connect/connection-pooling) — use pooled connections for web traffic and direct for migration/session-dependent operations.
- [Neon: choosing a connection method](https://neon.com/docs/connect/choose-connection) — pg is appropriate for a persistent Node.js server.
- [Express: production security best practices](https://expressjs.com/en/advanced/best-practice-security/) — TLS, cookie security, persistent session store and other application protections.
- [Vite: environment variables and modes](https://vite.dev/guide/env-and-mode) — client-exposed environment values must not contain secrets.

Other dependency and service choices are proposed design decisions. Verify package compatibility, SDK behavior, provider availability, costs and security configuration against current official documentation before adopting them. No production performance, connection, provider access or implementation outcome has been verified.

---

**End of document — Skill Set Architecture v1.0**
