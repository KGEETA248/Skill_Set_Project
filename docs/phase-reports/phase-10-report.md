# Phase 10 · Notifications, announcements and support

Development implementation awaiting manual acceptance. [Combined checkpoint, verification and limitations](phase-09-10-combined-report.md).

The shared role dashboard shows an inbox bell and notification centre with filters, paging, read, mark-all, archive and preferences. Category settings persist in PostgreSQL. Links lead to the existing authenticated role routes. The notification migration integrates domain events using transactional triggers. A Development worker handles audience resolution, scheduled publication, configured reminders and opt-in email.

## Announcements

Admin can target all active users, one role or academic scope. Faculty can publish only within current assignments. Academic audiences are Students in the course with optional subject context and batch restriction. Subject-only assignments cannot select a whole course. Drafts can be edited, scheduled, published or archived. Return a scheduled or published item to draft before editing. Revisions prevent stale changes. Archive is final. Expiry blocks recipients even when the worker is offline. Author statistics use recorded recipients of that publication revision and unique explicit read marks, not email opens. Counts can differ if eligibility changes or someone reads before processing.

## Support

Student and Faculty tickets start OPEN with NORMAL priority, an automatic reference, optional academic context and a verified owned payment reference where applicable. Admin sets the assignee, priority and optional due target. New means OPEN before the first state change. Admin replies move active tickets to WAITING_FOR_USER. Requester replies move them to IN_PROGRESS. Admin can also move an active ticket to IN_PROGRESS, WAITING_FOR_USER, RESOLVED or CLOSED. A resolved ticket may be reopened or closed by its requester or Admin. Closed tickets are final. Internal notes do not change visible status or send notifications.

Response time uses first visible Admin reply. Resolution time runs from creation to the latest resolution, cleared on reopening. Overdue means active and past the explicit target. Queue and category reports use ticket creation dates. Activity counts use post timestamps, delivery reports use notice creation and readership uses announcement creation. UTC date filters are inclusive. Exports cover the displayed page.

Changed areas include notification migration, recipients, announcements, worker, routes, reports, existing Nodemailer integration, configuration, server bootstrap and role UI. See [manual worksheet](../testing/phase-10.md), [notification operations](../notifications/phase-10.md), [API](../api/phase-10.md), [database](../database/phase-10.md) and [security](../security/phase-10.md).
