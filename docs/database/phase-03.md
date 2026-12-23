# Phase 03 · Academic schema and migration plan

The existing Skill_Set Development branch was matched to both local connection settings and the default branch was excluded. Use only the guarded direct migration runner. Check auth_migrations for the Phase 02 row, check for conflicting names, then apply 1790000000000_academics.js in one transaction. Reuse the existing history table. Check all nine new relations and the pooled role's privileges afterwards. No seed records, account rewrites or destructive rollback. If an error occurs inspect history before retrying. For an already applied change use an approved forward repair after review on an isolated branch.

## Model

All new tables have UUID primary keys and UTC timestamptz creation and update fields. Lifecycle transitions are explicit. No delete API. Audit events use the existing actor UUID and include the action and academic resource UUID without private field values.

- course_categories reserves a case-insensitive trimmed name and unique lowercase slug, including archived rows. Inactive categories cannot publish courses. Archive only after dependent courses are archived.
- courses references one category, reserves its slug permanently and stores public descriptions, objectives, prerequisites, eligibility, duration in weeks, access days, featured flag and local cover. Draft → published → unpublished → published. Archive a draft or unpublished course only after closing live batches.
- subjects, modules and topics reference their immutable parent. Sibling names and subject codes are unique ignoring case. Positive display order sorts siblings with ties resolved by name. Archived branches leave the syllabus. Archive removes affected subject allocations from active scope.
- batches references one immutable course. Unique names within a course, positive integer capacity and ordered inclusive dates. Upcoming → active or cancelled. Active → completed or cancelled. Terminal batches are retained and close their allocations. Dates do not trigger background transitions.
- faculty_assignments references faculty_profiles.user_id and a course. Optional subject and batch use composite keys with course_id. NULLS NOT DISTINCT prevents duplicate active scopes. Replacement closes the old row and creates a new one. Only active verified Faculty may receive assignments. Public visibility requires an explicit grant per current assignment. Revoked or terminal scopes confer no access.
- fee_configurations and completion_criteria store immutable revisions per course. The current revision has the highest version. Use the selected ISO currency's minor units and an optional fixed discount strictly below full fee. No tax assumptions or payment records. Counts are nonnegative and passing percentage is 0–100.
- The provisional publication gate approved for development requires complete fields, an active category, a positive final price, criteria and at least one live subject → module → topic chain. Public faculty must also have an active assignment marked public on a published course. No administrator approval is inferred from previous data.

The final FRD, PRD and RTM are absent. These development rules are scoped to the Phase 03 brief, not a replacement for the 409 requirements and 34 rules.

## Execution record

Applied 1790000000000_academics.js once through node-pg-migrate against the verified direct connection. The PHASE03_ONLY preflight required eight existing application and history tables with the single expected Phase 02 history row. The postflight showed seventeen tables including auth_migrations and two applied migrations. The pooled role had SELECT, INSERT and UPDATE privileges on all nine new tables. The direct endpoint fingerprint was supplied only to the migration process. No production connection, seed or authentication data changes.

Normal startup does not migrate. Do not repeat the one-time preflight on an already migrated database. For a separate approved development copy verify project, nondefault branch, endpoint and paired settings independently first. Only from the Phase 02 checkpoint with its schema history present, supply the direct hostname SHA-256 digest as DEV_ENDPOINT_SHA256 and set PHASE03_ONLY=yes in the process. Run npm.cmd run db:migrate -w backend. Never use this procedure to alter production.

Primary indexes support category and course slug lookup, category and status filters, sibling uniqueness, per-course revision lookup, batch status and live grant scope. The retained history table name auth_migrations is shared across phases. A single transaction advisory lock serializes academic writes during this low-volume phase. Public catalogue and Faculty projections use read-only repeatable-read transactions to prevent mixing revisions in the same response.
