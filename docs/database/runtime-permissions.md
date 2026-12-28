# Restricted runtime access · Phase 13.1

Development only. Never share connection strings, terminal history, authentication links or password screenshots. The .env files are ignored by Git. Keep them accessible only to the appropriate local account. The original backend/.env is preserved and is no longer loaded by npm scripts. Keep that legacy file in secure owner-only storage after cutover. A separate runtime operating-system account must have no read permission on migration or legacy credentials. Environment separation alone cannot protect files from another process running under the same Windows identity.

## Current handoff · 25 December 2026

**Development setup complete as of 28 December 2026. Skip initialization and proceed to section 3.** The owner already created skill_set_runtime on Development with LOGIN and a null password and applied scoped grants transactionally. Do not repeat section 1. The user subsequently authorized private random password initialization. Pooled login verified. PUBLIC unchanged. This permits temporary tables in a session-local schema. Creation of permanent tables and schemas is denied. Approval would be required to remove PUBLIC TEMPORARY. The startup guard accepts this exception only for Development.

## 1. Provisioning record for a fresh approved environment

1. Confirm the non-default Development branch in Neon, its database, direct endpoint and matching pooled endpoint. Verify a private SHA-256 fingerprint of the direct hostname against Development metadata. Check that skill_set_runtime is absent. Stop on any ambiguity or existing role.
2. Obtain explicit approval for creating the login and applying the [grant plan](../../backend/scripts/runtime-grants.sql). Removing PUBLIC temporary-table permission requires separate approval. This affects other users of this database. Review their needs first.
3. Use SQL in a reviewed transaction with the authorized owner. Neon grants administrative membership to roles created through its standard Console role creation flow. SQL permits a narrower login. See [Neon roles](https://neon.com/docs/manage/roles), [PostgreSQL role creation](https://www.postgresql.org/docs/current/sql-createrole.html) and [grants](https://www.postgresql.org/docs/current/sql-grant.html).
4. The intended statement below contains no secret. Apply only if the role has not already been provisioned. Keep the password unset until the user sets it. Do not create a second login.

```sql
CREATE ROLE skill_set_runtime LOGIN NOINHERIT NOSUPERUSER NOCREATEDB
 NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD NULL;
```

5. When separately approved, preserve the owner's TEMPORARY right and revoke only TEMPORARY from PUBLIC on the verified database. Do not revoke PUBLIC CONNECT or schema USAGE. A role-specific revoke cannot cancel an inherited PUBLIC grant. Apply runtime-grants.sql in the same transaction. Roll back if the inventory, grants or safety checks disagree. No role memberships, table ownership transfers, schema changes or broad future grants are needed.
6. Do not reuse the owner connection for Express. The login needs SELECT on both views, scoped application DML, USAGE on application sequences, and the existing invoker functions. The catalog audit checks the effective rights. History tables are append-only, including audit, reconciliation and payment events. On payments only refunded can change. Checkout price snapshots cannot change. No runtime migration history access. Only sessions, two single-use token tables and completion queue permit deletion. The allocation query locks the mutable order, payment and account under the allocation advisory lock. Enrollment rows are read-only after insert.

## 2. Enter credentials privately

1. For an existing passwordless skill_set_runtime role, Neon requires the first password through SQL. Console Reset only works after initialization. Client-generated password hashes can fail with SQLSTATE XX000. Use a private terminal with verified TLS. See [Neon role guidance](https://neon.com/docs/manage/roles).
2. On this Development workstation the ignored local helper requires the existing matching direct owner settings in backend/.env and the passwordless restricted pooled URL in backend/.env.runtime. Run `node backend/tmp/set-runtime-password.mjs` from the repository root and enter your unique password twice. The helper passes the original value over verified TLS as a transaction-local parameter and quotes it on the server. It updates the local URL after commit. It does not change role grants. The helper is local to this workstation.
3. Once the helper succeeds, keep the saved URL intact. Never paste it into a command or chat. Verify the runtime has the required session, SMTP and Test Mode settings. Keep both owner URLs and RESERVATION_MINUTES out of the runtime file. Only proceed to step 5 after setup succeeds.
4. Only for an authorized migration, supply MIGRATION_DATABASE_URL privately to the migration process, using the existing direct owner connection. Set NODE_ENV to development, DEV_DATABASE_NAME to the selected database name and DEV_ENDPOINT_SHA256 to the independently verified fingerprint. The optional backend/.env.migration belongs only to the migration operator. Prefer a migration-only process environment under a separate account. No DATABASE_URL or DATABASE_URL_UNPOOLED should be present there. Do not run a migration for this role change. The migration runner checks the direct hostname fingerprint, database, non-runtime identity, TLS and schema CREATE.
5. Close any PowerShell session containing inherited owner credentials. Open a fresh terminal in the project root and run the following individually. Stop on failure. The first command runs only metadata reads. It must report zero truncatable tables. The second starts the normal application including workers and needs a safe Development mail configuration.

```powershell
npm.cmd run db:permissions -w backend
npm.cmd run dev
```

## 3. Verify on screen

Keep passwords and configuration off screen. Check /api/v1/health/live and /api/v1/health/ready on localhost port 5000. At http://localhost:5173/login enter each role privately in separate profiles. Compare the existing Admin ledger and batch, Faculty assignment scope and Student course and receipt with the prior baseline. Check session renewal and logout, communication visibility, attachments, reporting and historical award access. Confirm no identity or credentials appear in errors. Use only authorized disposable fixtures for changes. Do not initiate payments, send bulk email or exercise destructive SQL. Record P13-063 separately from these functional observations.

## 4. Future migrations and recovery

Review [default privileges](https://www.postgresql.org/docs/current/sql-alterdefaultprivileges.html) for the actual object creator. Add explicit grants and update the [permission contract](../../backend/scripts/runtime-permissions.sql) in the same review as each migration. Check both invoker and security-definer functions, PUBLIC EXECUTE, sequence dependencies, triggers, views and row locks. No blanket grants on future objects. Recheck the contract after migration and before enabling workers. On failure stop the API, preserve evidence and correct only missing or excess permissions under approval. Keep the direct credentials confined to the migration process. Never fall back to an owner-backed API.
