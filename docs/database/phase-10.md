# Phase 10 data model

Applied 1805000000000_notifications.js after the communication migration on Neon Development. Application table inventory including migration history increased from 48 to 60. Migration ledger increased from eight to ten. Application role checks covered SELECT, INSERT and UPDATE on all twelve new tables plus SELECT on comm_members.

- tickets extends a support thread with a unique identity reference, category, priority, optional assigned Admin, optional payment order and target. Replies, attachments, private notes and history reuse Phase 09 primitives.
- announcements stores revisioned audience and scope, author, private file, priority, publication, expiry and lifecycle. announcement_reads is unique per revision and reader.
- notice_jobs holds durable event IDs, typed references, schedule, retry state, processing timestamp and optional unique reminder key. Twelve capture_notice triggers observe committed domain changes without replaying existing records. Communication writes enqueue directly in their transaction.
- notices is both inbox and optional delivery state. Recipient and job are unique together. Seen, archived, delivery, attempts, diagnostic and retry timestamps are independent. The original payment_mail queue remains dedicated to payment confirmation.
- notice_settings stores individual channel flags by recipient and category. Partial indexes support the live inbox, unprocessed outbox and pending delivery. Scheduled announcements have a status/time index.

The runner checks prior history and applies both migrations in order in one transaction. Do not rerun initial setup on this Development database. No existing rows were reset or deleted. No Production migration or destructive rollback is included.
