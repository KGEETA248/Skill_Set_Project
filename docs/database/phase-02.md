# Phase 02 authentication design and migration plan

## Scope before DDL

The Phase 02 brief and architecture sections 6–8 and 14 are the working baseline. The signed FRD copy, PRD and row-level matrix are absent. These mappings are provisional. PUB-06/07 and STU-001–008 cover student self-registration, verification, recovery, identity and profile. ADM-024–028 and ADM-031/032 cover faculty provisioning and account status only. COM-001–011 cover common identity, guards and profile. COM-010 awaits private media. BR-01–05 map provisionally to student self-service, administrator-only faculty provisioning and access checks. BR-21/26/27/30 are boundary references only pending exact text. No academic access follows from a role alone.

Confirmed limits allow name and profile phone edits only. Admins can change status only for verified Students and Faculty. Admin has no phone profile. Email, role and professional fields are immutable through profile endpoints.

## Relations

- users has UUID id, full_name, canonical lowercase trimmed unique email, Argon2id password_hash, constrained role and status, verified_at, must_change_password, session_version, last_login_at, terms_at, privacy_at and creation/update timestamps. Pending users cannot log in. Verification is required for active and inactive states. Bootstrap is trusted local provisioning. The first administrator is unique by serialized bootstrap check.
- student_profiles and faculty_profiles each have user_id as PK and a unique UUID public ID, phone and creation/update timestamps. Composite foreign keys match the corresponding user role. Faculty has qualification, experience in whole years, specialization and biography. Admin provisions a temporary password through a separate confidential channel. Faculty must verify their mailbox and change the temporary password.
- sessions uses the connect-pg-simple sid primary key, sess JSON and indexed expire timestamp. Session contents include the CSRF nonce, user UUID and version after authentication. A version mismatch revokes stale sessions even if a concurrent store write recreates a row.
- email_verification_tokens and password_reset_tokens each hold one outstanding SHA-256 digest per user, a unique digest key, created_at and expires_at. Resend replaces the prior digest. Consumption locks the user and deletes the matching unexpired row in the same transaction as the change. No raw token is stored in application tables.
- audit_logs holds UUID id, optional actor and target user FKs, event and timestamp. No payloads or credentials. No cascading account deletion. PostgreSQL timestamptz stores instants and the migration sets UTC.
- auth_migrations is node-pg-migrate bookkeeping. No other application tables are in scope.

## Execution and recovery

1. Match the direct hostname to the existing Skill_Set Development read/write endpoint using Neon metadata. Confirm it is neither default nor production and the pooled URL points to that endpoint and database. Require NODE_ENV=development and an independently supplied SHA-256 fingerprint of the verified direct hostname. Never put a connection string in an argument.
2. Inspect public table names for collisions and privileges. Use the direct pg client with certificate verification. Apply only 1780000000000_auth.js in one transaction. The migration is forward only. Any name conflict aborts instead of overwriting data. Do not use schema reset, down or automatic startup migrations.
3. Inspect the created table names and migration history. Confirm runtime access before manual account creation. Use a separate limited runtime role where available.
4. On failure, inspect sanitized errors and current schema before retrying. Transaction failure should roll back application DDL. For a committed issue stop auth writes, retain records, prepare an approved forward repair or validate a Neon point-in-time recovery on an isolated branch before any cutover. Never drop tables or restore over production.
