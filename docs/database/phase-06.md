# Phase 06 database changes

The pooled and direct backend connections matched the non-primary, non-default Skill_Set Development endpoint and database. The preflight found 29 application tables including migration history. The guarded migration runner checked five previous migration names and applied only 1801000000000_library.js using the existing direct TLS connection. The inventory reached 37 tables and six migrations. Pooled SELECT, INSERT and UPDATE privileges were confirmed for all eight additions. No prior table reset, seed, data deletion, migration replay or Production change. No migration is required at startup.

| New table | Role and constraints |
|---|---|
| library_categories | Unique normalized name, description and reversible activation. No category deletion endpoint. |
| library_books | Contributor FK, category FK, bibliography, rights, download permission, draft/published/archived lifecycle, timestamps and optimistic revision. |
| library_mappings | One course and optional subject per association. Composite FK enforces course membership. A partial unique index prevents duplicate active mappings including course-only rows. Superseded links retain end dates. |
| library_files | Random object UUID, file kind, original name, uploader, MIME, size, validated PDF page count, upload and replacement dates. One current file per kind and book. No binaries. |
| library_saved | One active or inactive flag per Student and title. |
| library_progress | One page and timestamp per Student and PDF version. Removal hides reading history and resets the position without deleting audit events. |
| library_bookmarks | Unique Student, file version and positive page with reversible activation. |
| library_events | Indexed history of book revisions and Student delivery events. Actor, action, optional file ID and timestamp retained. |

Library mappings, approval, rights and access rules are distinct from course lecture materials and academic categories. The existing audit_logs receives management events. Student identity references student_profiles.user_id. Course access joins verified payment and valid enrollment via the existing checkout order. A title is available through any eligible mapping. Enrollment changes remove access unless another mapping still authorizes it. Phase 04 currently represents access through account state and enrollment validity, with no separate revoked flag. Refund review follows existing validity rules.

Admin edits, scope changes, uploads and publication use account locks, the academic transaction lock and expected revisions. Student activity uses the current session and a shared book lock. Replacement retains previous file and reading records without reusing their page numbers. Category deactivation suppresses Student access independently of the book status. Re-enabling can restore previously published titles.

The migration intentionally provides no destructive down path. Back up metadata and private objects together. Do not rerun the migration on ordinary startup.
