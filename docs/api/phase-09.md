# Phase 09 HTTP reference

Base path `/api/v1/me/communication`. Development sessions require an active verified user with any temporary password changed. JSON responses wrap data. Supply the same-origin session, Origin and X-CSRF-Token from GET /api/v1/auth/csrf for mutations. Use UUIDs for entity IDs, string decimal IDs for messages. Unauthorized objects are unavailable even when the URL is known.

| Method | Relative route | Inputs and result |
|---|---|---|
| GET | /options | Allowed course, subject, batch, module, topic and lecture choices, Student Faculty contacts and file limit |
| GET | /threads/{kind} | doubts or chat. q, page (zero-based), course, subject, batch, teacher, status, mine=yes. 20 recent rows with more flag and scoped counts |
| POST | /threads/doubts | course_id, subject_id, optional batch_id, module_id, topic_id, lecture_id, title, visibility and message fields |
| POST | /threads/chat | course_id, subject_id, optional batch_id and faculty_id. Returns new or existing id |
| GET | /threads/{kind}/{id} | Header, transitions, history and last 30 chronological messages. Pass before with oldest displayed post ID for older messages |
| POST | /threads/{kind}/{id} | action reply plus message, status plus status, read plus post ID for chat, report plus post and fixed reason, or Admin hide plus post for doubts |
| PUT | /uploads/{userId}/files?name=... | Current account only. One raw octet-stream body with Content-Length, X-File-Type and X-Usage-Rights confirmed. Returns scanned id and name |
| GET | /files/{fileId}/file | Current attached object permissions required. Add download=1 to save |
| GET | /notifications?bell=1 | messages is the participant's unread count |
| GET, POST | /reports | Admin type=Reports lists flags. Acknowledge with post and reporter IDs |

Messages require a trimmed body (1–5000 characters), a fresh request_id UUID and optionally file, the scanned ID. Reuse the same UUID on a transport retry. Title length is 2–150. A lecture requires the corresponding topic, module and subject. PRIVATE is the UI default. COURSE has no batch. BATCH needs the current allocation. A shared Student may follow up but only the owner can resolve on the Student side.

400 indicates invalid input, 401 a missing session, 403 or 404 denied scope, 409 a stale transition or attachment, 413 oversized input, 415 mismatched type, 429 throttling and 503 an unavailable dependency. Refresh context before retrying permission or state errors.
