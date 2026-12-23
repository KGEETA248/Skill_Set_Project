# Phase 03 API

Prefix every route with /api/v1. [Phase 02 authentication](phase-02.md) remains in effect. All Admin and Faculty requests require an active, verified session with the matching database role and completed password change. Writes use JSON, exact configured Origin and the session nonce from GET /auth/csrf in X-CSRF-Token. The API derives ownership and actor identity server-side. URL IDs are UUIDs unless identified as slugs. Account administration uses users.id, distinct from a profile's accountId.

## Response and validation

Success returns {data}. GET returns an array or single object as described. Saves return id and message (201 on top-level create, otherwise 200 including nested creation). Reset initiation returns generic 202. Failures use the Phase 02 error envelope with requestId. Expect 400 for invalid data or IDs, 401 for absent or revoked sessions, 403 for permissions or CSRF, 404 for missing records, 409 for duplicates, invalid transitions or scope conflicts, 429 for throttling. Unexpected errors are sanitized. Do not log bodies, cookies or links.

PATCH for academic editors is a full form replacement. Send exactly the fields listed. Text is trimmed. Names, codes and titles are 1–200 characters. Long text is 1–10000 unless optional, summary at most 500. Slugs contain lowercase ASCII letters or digits separated by single hyphens. Dates are YYYY-MM-DD. Counts, order and monetary amounts are JSON integers. Category, syllabus and batch name rules are in [database design](../database/phase-03.md).

## Admin routes

| Method and path | Contract |
| --- | --- |
| GET /admin/summary | Nine named counts for registered and active students, total and active faculty, total/published/draft courses, total subjects and batches. Totals include historical rows. |
| GET /admin/academics | Editor snapshot with categories, courses with current revisions, subjects, modules, topics, batches, allocations and teacher choices. |
| GET /admin/categories, /admin/courses, /admin/subjects, /admin/batches | Corresponding collection. GET /admin/courses/:id and /admin/batches/:id return one. |
| POST /admin/categories, PATCH /admin/categories/:id | name, slug, description, status ACTIVE or INACTIVE. ARCHIVED only on edit. |
| POST /admin/courses, PATCH /admin/courses/:id | title, slug, category_id, summary, description, objectives, eligibility, prerequisites, weeks, access_days, thumbnail, featured, currency, fee, discount, lessons, assignments, exams, passing. Draft initially. |
| POST /admin/courses/:id/publish, /unpublish or /archive | Append one action to the course URL. Empty JSON object. Publication requires a complete live syllabus path. Unpublish before archival. |
| GET /admin/courses/:id/subjects | Flat course subject list including archive flag. |
| POST /admin/courses/:id/subjects, /admin/subjects/:id/modules, /admin/modules/:id/topics | name, description and positive position. Subjects also require code. Parent comes from path. |
| PATCH /admin/subjects/:id, /admin/modules/:id, /admin/topics/:id | Same fields, no parent reassignment. POST to the same item path plus /archive with empty object to retire. |
| POST /admin/batches, PATCH /admin/batches/:id | course_id, name, description, starts, ends, capacity and status. Positive capacity, ends on or after starts. UPCOMING initially. Use edit for cancellation or completion. |
| GET /admin/faculty, /admin/students | Phase 02 lists with specialization for Faculty. POST /admin/faculty and PATCH /admin/users/:id/status retain Phase 02 contracts. |
| GET /admin/faculty/:id, /admin/students/:id | Role-specific account details, registration, verification, last sign-in and up to twenty recent account activity events. |
| PATCH /admin/faculty/:id | qualification, experience (0–100 whole years), specialization and biography (0–2000 characters). No identity fields. |
| POST /admin/faculty/:id/reset | Empty object. Active Faculty only. Reuses the existing reset workflow. Never returns the link. |
| POST /admin/faculty/:id/assignments | course_id, subject_id (nullable), batch_id (nullable), public_profile (explicit boolean). Only active Faculty. Subject and open batch must belong to this course. |
| PATCH /admin/allocations/:id, POST /admin/allocations/:id/remove | Replace scope using the same assignment body, or close the record with an empty object. Faculty identity is fixed. |

Course weeks and access_days are positive. Local thumbnail identifiers are frontend, java, mern, python, sql and testing. featured is boolean. The runtime ISO currency list comes from Intl.supportedValuesOf. Enter major units in the UI. API fee and discount are integer minor units, maximum 999999999999. Fee must be positive. Discount must be nonnegative and below fee. Completion counts are nonnegative and passing is an integer from 0 to 100. Fee and completion revisions are written with the course in one transaction. No tax or currency conversion is performed.

## Read-only views

- GET /faculty/scope and /faculty/courses return the caller's current assignment rows with title, selected batch dates and status if applicable and the allowed syllabus. GET /faculty/subjects flattens those subject lists. GET /faculty/batches restricts rows to explicit batch grants. Overlapping scopes can repeat a subject. No caller-selected Faculty ID.
- GET /public/catalogue returns categories (names represented in the live catalogue), courses and faculty. GET /public/categories, /public/courses and /public/faculty expose the corresponding arrays. GET /public/courses/:slug and /public/faculty/:id return one public record or 404. The public Faculty key is the profile UUID. Projection excludes contact details, login ID, account state, batch assignments and students.
- Students use the same public catalogue. No enrollment or paid lesson access is granted. Filtering, ordering and ten-row Admin list pagination operate on loaded collections. Add server pagination before large-scale deployment.

## SKS-BUG-002 · Publication readiness

GET /api/v1/admin/courses/:id/readiness requires an authenticated, verified Admin who has completed any mandatory password change. Supply the course UUID. The success envelope contains data.ready and data.checks. Each check contains key, label, passed and hint. The hint is null for a met requirement. The six keys in display order are category, price, criteria, subject, module and topic.

- The course must have an active category. The latest fee version must use a supported ISO currency and have a positive price after the nonnegative fixed discount.
- A saved completion configuration counts even when its minimums are zero. No new thresholds apply.
- Each curriculum level must be reachable from this course through non-archived parents. One complete chain suffices. A missing subject blocks all three levels.
- Readiness measures prerequisites only. Lifecycle rules still limit publishing to DRAFT or UNPUBLISHED. The POST action checks the same requirements again inside its existing transaction. There is no client override.
- Invalid UUID returns 400, absent course 404 and authorization failures 401 or 403. A blocked publication returns 409 ACADEMIC_CONFLICT with error.details listing the failed check objects and error.message naming the gaps. The same guard rejects archiving a published course’s last live syllabus path and rolls back the attempted change. Other lifecycle conflicts can still return empty details.
- Admin list, snapshot and course detail queries now retain courses with missing price or criteria revisions for repair. The public projection remains unchanged.
