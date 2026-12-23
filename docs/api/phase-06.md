# Phase 06 REST API

Under /api/v1, use /admin/library, /faculty/library or /student/library as the base. Existing PostgreSQL sessions, verified accounts, mandatory password change and rate limits apply. Mutations require the configured origin and X-CSRF-Token from /auth/csrf. Use application/json except for the two binary upload slots. Responses use the shared data or error envelope, except for file bodies.

| Method and suffix | Contract |
|---|---|
| GET /dashboard | Role-scoped categories, paths, recent titles, limit in bytes and counts. Includes staff usage, Faculty contributions, activity and popular titles or Student saved count and reading history. |
| GET / | Authorized catalogue. Returns items, total, languages and years. Page size 12. |
| GET /:id | Details, permitted mappings, version IDs, reading position and active bookmark pages. Staff also receive rights and modification history. |
| GET /:id/pdf?v=UUID | Current authorized version. Add &download=1 only for permitted attachments. |
| GET /:id/cover?v=UUID | Protected current JPEG or PNG object. |
| POST /categories, PATCH /categories/:id | Admin only. Send name, description and active. Deactivation hides associated books, retaining links. |
| POST / | Staff create a draft. Ownership comes from the session. |
| PATCH /:id | Staff send complete editable metadata plus current revision. Resets visibility to draft. |
| PUT /:id/pdf or /:id/cover | Staff send name and revision query parameters, a binary application/octet-stream body, Content-Length, X-File-Type and X-Usage-Rights set to confirmed. Requires scan and validation. |
| POST /:id/status | Send status and revision. Only Admin may set PUBLISHED. DRAFT unpublishes. ARCHIVED is terminal. |
| POST /:id/activity | Student only. Personal collection and page actions below. |

Search with q (title, author, description or ISBN), course, subject and category UUIDs, language, year and one-based page. Sort values are recent, title, author, reading and staff-only popular. Staff can filter status or section=faculty. Students can use section=saved or section=reading with sort=reading. Filters operate on the scoped catalogue. Unknown filter fields are rejected.

Metadata fields are title, author, description, category_id, rights, language, downloadable and mappings. Each mapping requires course_id and subject_id (nullable for a whole course). Optional publisher, edition, isbn and numeric year may be omitted. Admin manages all books. Faculty require current non-batch teaching authority for every selected course and subject and ownership of the contribution. Admin publication is the approval action required by architecture section 9.2. No separate review submission is necessary.

Student activity payloads use a type field. Use save with boolean active, progress with file UUID and page, bookmark with file, page and boolean active, or forget with file. The backend verifies the current PDF version and page bounds. These operations never change learning or payment status.

Common failures include 400 invalid input, 401 missing session, 403 role, scope, download or CSRF failure, 404 unavailable book or version, 409 stale revision or invalid state, 413 size, 415 invalid type or PDF, 429 rate limit and 503 unavailable scanner or storage. Reload stale details before retrying.
