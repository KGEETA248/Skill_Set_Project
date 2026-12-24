# Phase 10 HTTP reference

Use the authenticated JSON, CSRF, file and error conventions from [Phase 09](phase-09.md). All routes are relative to /api/v1/me/communication.

| Method | Route | Contract |
|---|---|---|
| GET | /notifications | category, status read or unread, page. Returns 20 items, more, settings and total unread. bell=1 returns five recent items and unread chat count |
| POST | /notifications | action read or archive plus ID, all for all active inbox items, preferences plus category, app and email booleans |
| GET | /announcements | id or q, priority, status, page. Returns current editable or readable rows and owner statistics |
| POST | /announcements | action save with title, body, priority, audience, optional course_id, subject_id, batch_id, file and nullable expires. Existing rows require id and revision. Other actions read, schedule with publish_at, publish, unpublish or archive |
| GET | /threads/support | Own queue or Admin queue. q, category, priority, role, status, page |
| POST | /threads/support | title, category, optional authorized course_id and order_id, and Phase 09 message fields |
| GET | /threads/support/{id} | Visible replies, ticket header, events, allowed actions and optional before cursor |
| POST | /threads/support/{id} | action reply or Admin note plus message fields, status plus status, Admin manage plus priority, nullable admin_id and due_at |
| GET | /reports | Admin type, q, from, to (inclusive UTC dates), page. 25 rows. Activity, Courses, Subjects, Batches, Faculty, Support, Queue, Delivery, Failures, Jobs, Readership and Reports |
| POST | /reports | Acknowledge flagged metadata with post and reporter |

Use ISO UTC instants for timestamps. Priorities NORMAL, HIGH and URGENT. Audience ALL, STUDENT, FACULTY, ADMIN or ACADEMIC. The UI exports the displayed authorized page as quoted CSV with newline normalization and leading spreadsheet operators escaped. No recipient-creation or arbitrary notification URL endpoint exists.
