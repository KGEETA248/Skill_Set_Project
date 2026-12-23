# Development learning migration

Verified Skill_Set / Development was neither default nor primary. Both pooled and direct hostnames matched the branch endpoint and database. Reviewed 25 preexisting tables and guarded migration history. The direct migration runner applied 1800000000000_learning.js once after auth, academics, payments and student batches. History advanced from four to five, inventory to 29 tables. The pooled role had SELECT, INSERT and UPDATE on all four additions. No prior migration was replayed. No seed data or existing row modifications. Do not migrate again for application startup.

| Table | Relationships and integrity |
|---|---|
| learning_items | One Faculty owner and topic per lecture or material. Optional batch and parent lecture. Hierarchy resolves through modules and subjects. Draft, published or archived, positive sequence and revision. |
| learning_files | UUID private object reference, validated metadata and optional duration. One current version per item via partial unique index. Replaced files retain their references. |
| learning_events | One actor, action and timestamp per unique item revision. Each write also uses existing audit_logs. |
| lecture_progress | Existing enrollment order UUID identifies student and course. Composite item and file FK. Primary key per enrollment, lecture and file version. One current progress row per lecture and enrollment, older versions retained. |

Application checks enforce assignment, topic and batch compatibility, ownership and parent lecture eligibility. Content writes take the same transaction advisory lock as academic edits. A stale revision fails instead of overwriting newer work. File transfer and scanning run outside database transactions. No file bytes enter PostgreSQL.

Progress uses PostgreSQL numeric multiranges. Overlapping segments count once. New positions and coverage are written under a row lock. A new video has its own progress. Archival removes visibility without erasing historical records. Course validity comes from the existing paid enrollment. There is no separate revocation status column in Phase 04. Inactive accounts, missing enrollments and expired validity deny learning access. Existing refund review leaves validity unchanged. No batch date restriction is added to student playback.

There is no destructive down migration. For recovery preserve both database and private files and use the approved Development recovery workflow.
