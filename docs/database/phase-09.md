# Phase 09 data model

Applied 1804000000000_communication.js first in the combined Development migration transaction. The existing runner validates the direct endpoint fingerprint, paired pool, database name, Development mode, previous history and DDL privilege. The two migrations expect 48 existing application and history tables and eight migrations. Do not repeat the initial COMM_ONLY guard on a migrated database.

- comm_members joins paid enrollment, active identity and non-archived course. enrollments references payments. Batch is null until a student_batch_changes record exists. studying, teaching and comm_scope check membership, live assignments, hierarchy and optional published lecture.
- threads stores typed discussion headers. Student owner and designated Faculty are the two chat participants. The partial unique index treats null batch values as equal. A support thread also has a Phase 10 tickets row.
- posts uses a monotonic bigint cursor, sender-scoped request UUID uniqueness, optional single file and private-note and moderation flags. Chat reads use a composite foreign key to a post in that conversation. Updates only move forward.
- thread_events preserves actor and transition history. post_reports allows one report per post and reporter. comm_files holds validated metadata and claim state. File bytes stay on private disk.
- Transactions lock the actor, then the thread for changes, and write audit entries, posts, events and applicable notification jobs together. List and chat indexes cover ownership, participants, recency and cursor paging. Files can be claimed only by the uploader, once.

Both phases deploy together. Preserve records and disable affected application code for containment if necessary. No destructive down migration or historical purge is provided.
