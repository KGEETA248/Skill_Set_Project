# Phase 10 security notes

Use [Phase 09 protections](phase-09.md) for sessions, files and object checks. An inbox mutation always includes the signed-in recipient. Links consist of server-defined role paths and IDs and enter protected source routes. Notice labels can remain after permission changes, but never contain chat body, grades, payment details, ticket contents or uploaded filenames. Role and enrollment checks apply at the destination. Generic mail uses a fixed subject, escaped HTML and a text alternative. No credentials or raw SMTP failures appear in delivery reports.

An announcement is visible only to authorized managers or its currently eligible audience while published and unexpired. Recheck creator assignment for Faculty announcements. A withdrawn draft is editable by its managers. Files for expired or archived items are withheld. Students cannot create announcements. Only an active Admin can be assigned a ticket.

Internal notes are excluded from requester queries, message search, previews, ordinary history, notification events and activity counts. Only Admins can retrieve the note file. Requesters supply only their own order references and authorized courses. Ticket resolution never issues a refund, changes access or alters a grade.

Keep optional mail off except for controlled review. Review unconfirmed delivery with the provider before any manual intervention. Review production storage, message retention, worker capacity, recovery and shared rate limits before release.
