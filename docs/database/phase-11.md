# Phase 11 · Neon Development

1806000000000_certificates.js follows the ten earlier migrations. The Development runner checks the unpooled endpoint hash, matching app pool, database and history. CERT_ONLY is a first-application guard. Do not repeat on a migrated database.

- completion_criteria retains existing versions. Additive requirements JSON defaults to an empty object and carries optional lecture coverage and mandatory activity IDs.
- completion_activities joins current published lecture files, assignments and assessments. Current hierarchy, allocation and availability are checked when evaluating.
- completion_queue coalesces work by enrollment. Change triggers enqueue enrollments on domain changes. The Development implementation deliberately scans all enrollments on relevant changes. Replace with targeted queues before scaling.
- course_awards has one earned timestamp and frozen JSON snapshot per enrollment. award_templates holds append-only settings versions.
- certificates stores unique number and random verification UUID, version reference, frozen details, optional unique predecessor, PDF bytes, attempts and verification counters. Partial unique indexes enforce one valid and one pending or failed issuance per enrollment.
- certificate_events holds actors, actions, timestamps and reasons. The existing notice_jobs and notices handle delivery.

The worker uses transaction locks, retries rolled-back work and commits replacement and original status changes together. No historical deletion or destructive rollback. Generated files are private PostgreSQL bytea values rather than public assets. Monitor database size and backups.
