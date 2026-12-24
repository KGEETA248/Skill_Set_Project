# Assignment API and counting rules

The base is /api/v1/{role}/assignments with role admin, faculty or student. Development only. Require a current verified active account, matching role and completed password change. Existing session throttling, same-origin JSON and X-CSRF-Token apply. Binary PUT also requires the CSRF token and permitted origin. The API returns data or the existing error envelope, except for authorized attachments and CSV.

| Method and suffix | Access and contract |
|---|---|
| GET / | Scoped summary, recent activity or released feedback, filter options and list. Faculty receive assigned subject/audience combinations and curriculum options. |
| GET /:id | Details, reference files and limits. Student receives own draft, history, released scores and canSubmit. Staff receive event history. |
| POST / | Faculty creates draft with title, description, instructions, course_id, subject_id, nullable batch_id, module_id and topic_id, positive maximum, available_at, due_at, formats, allow_late and allow_retry. Supply ISO timestamps with offset. |
| PATCH /:id | Owner Faculty sends all fields plus revision. Draft without saved work only. |
| POST /:id/status | Owner sends revision and status PUBLISHED, DRAFT, CLOSED or ARCHIVED. EXTEND with due_at moves the original deadline forward. |
| PUT /:id/files | Owner Faculty draft reference or Student draft submission upload. See [storage](../storage/phase-07.md). |
| DELETE /:id/files | Retire the selected draft attachment using replace UUID, revision, optional work UUID and empty JSON body. |
| GET /:id/files/:file | Preview current authorized file or request download=1. Office files are attachments. |
| PUT /:id/submission/draft | Student sends version, revision (0 for new), answer and notes. Version must be next after latest final. |
| POST /:id/submit | Student sends saved work UUID, its revision and assignment_revision. Successful response includes immutable version ID, timestamp and late flag. |
| GET /:id/submissions | Admin or authorized Faculty roster, latest submissions and current states. |
| GET /:id/submissions/:order | Admin or authorized Faculty access to the enrollment's final versions, evaluations and requests. Private drafts excluded. |
| POST /:id/submissions/:order/evaluate | Owner Faculty sends work UUID, latest evaluation revision (0 initially), feedback and action. draft or release requires marks. request requires reason and future due_at. |
| GET /reports/list or /reports/csv | Admin or scoped Faculty. JSON group totals and paginated rows or CSV of all matching individual rows. Keep downloaded student data private. |

## Filters and permissions

Lists use page starting at 1, 15 rows per page. Assignment filters are q, course, subject, batch, faculty, status, clock, Student state and sort=recent (default nearest deadline). Roster and report filters are student (name or Student ID), state (including Late) and group (allocated batch). Group totals and summary cards are independent of row filters. Scope is enforced in PostgreSQL before application filtering. The API paginates output in memory. Large datasets may need database-side pagination and separate aggregates. CSV escapes quotes and protects formula-like prefixes.

Admin can monitor records and files but cannot create work, change marks or request revisions. Faculty must own the assignment and hold an active matching teaching assignment. A batch-only grant cannot target every Student. The Student's account, verified payment, current enrollment and actual allocation for restricted tasks are checked afresh. Payment reservation alone is insufficient. No extra batch attendance dates. A closed task remains readable when eligible. Draft and archived tasks are hidden. Previously submitted work remains available to authorized staff as historical evidence after an enrollment or allocation change.

Invalid input returns 400, session expiry 401, unauthorized role or scope 403, unavailable object 404, stale version, invalid transition or deadline conflict 409, size 413, rejected type 415, throttling 429 or unavailable storage/scanning 503. Refresh after conflicts. The server clock is authoritative.

## Counting rules

- Total assignments counts accessible assignment IDs once. Staff status counts use the recorded status. Published includes scheduled tasks. Upcoming counts published assignments already available with deadlines still ahead, excluding Student work already submitted unless revision is outstanding.
- Eligible students counts distinct Student IDs in current open or closed rosters. Eligible student tasks counts eligible assignment and enrollment pairs. Pending or not submitted counts eligible pairs with no final. Missing is the subset past the original deadline or closed. Private drafts have no effect.
- Submitted counts pairs with at least one final, including historical staff records. Late is an attribute of the latest final using its immutable deadline. Awaiting evaluation means a latest final without a release or revision request. A private grade still counts as awaiting. Evaluated means a released latest final without an outstanding request. Requests count latest finals awaiting one revision. Earlier versions remain in history, never counted twice.
- Completion is the rounded percentage of eligible pairs with a final, including those needing changes. Empty denominators show a dash. This is submission participation only. No grade threshold, course completion or certificate decision follows from it.
- Group by course, subject, target batch (course-wide separately) or Faculty ID. The roster filter uses actual current allocation when visible. Student overdue counts outstanding initial or requested work after the applicable deadline. A closed assignment can be missing before its deadline. Student recent feedback lists up to five latest released current results. Staff activity lists up to twelve recent events.
