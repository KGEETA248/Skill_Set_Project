# Phase 05 API

Prefix /api/v1. Existing Development sessions, verified active accounts, mandatory password change, role checks and rate limits apply. For mutations use the same-origin CSRF flow from GET /auth/csrf and X-CSRF-Token. JSON except binary PUT. Results use data or the shared error envelope. File responses are private and uncached.

| Method and path | Permission and behavior |
|---|---|
| GET /admin/learning or /faculty/learning | Returns subjects, selectable paths, limits and content including history and per-lecture progress counts. Admin sees all. Faculty sees their own items within active assignments. |
| GET /{admin or faculty}/learning/:id | Authorized metadata, history and file details. |
| POST /faculty/learning | Create a draft with kind (lecture or material), topic UUID, batch UUID or null, lecture UUID or null, title, description, integer sequence and downloadable boolean. Attachments require matching owner, topic and audience. |
| PATCH /faculty/learning/:id | Send revision, title, description, sequence and downloadable. Lecture download must be false. Scope stays fixed. |
| PUT /faculty/learning/:id/file?name=...&revision=... | Raw application/octet-stream with Content-Length, X-Usage-Rights set to confirmed and optional original X-File-Type. Creates or replaces the current file after scanning. Recheck draft and publish separately. |
| POST /{admin or faculty}/learning/:id/status | Send revision and status PUBLISHED, DRAFT or ARCHIVED. Publication requires a verified file and valid author scope. Archive is terminal. |
| GET /{admin or faculty}/learning/:id/file | Authenticated preview of nonarchived file. Office files use attachments. |
| GET /student/learning/:order | Current account's paid, valid enrollment, configured lesson target, watch threshold and published curriculum with progress. Order is the local enrollment UUID, never a provider ID. |
| GET /student/learning/:order/:id | One authorized published resource with progress. |
| GET /student/learning/:order/:id/file | Authorized file with Range support. Add download=1 for an allowed attachment. Matching allocated batch required only for batch items. |
| POST /student/learning/:order/:id/progress | Send current file UUID as file, numeric position in seconds and boolean sync. Returns position, unique seconds, last_seen and completed_at. |

Play and seek synchronization earns no coverage. Regular saves run approximately every eight seconds during playback and on pause or end. Only positive intervals up to 25 seconds consistent with elapsed server time at up to 2× with timing tolerance count. Long gaps, repeated intervals and jumps do not independently prove viewing. Client telemetry is participation evidence only. Current course criteria specify a lesson count and no permission for manual completion. No manual override, course award or certificate is exposed.

Bad input returns 400, missing session 401, role or CSRF denial 403, unavailable records 404, state conflicts 409, size 413, unsupported file 415, invalid range 416, rate limit 429 and unavailable storage or failed scanner 503. Refresh before retrying conflicts.
