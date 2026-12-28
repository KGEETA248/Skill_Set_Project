# Phase 13.1 · Database security and release blockers

25 December 2026 · phase/13-integration-stabilization · **NOT READY — ADDITIONAL FIXES REQUIRED**

## Root cause and remediation

The Development pooled login was the same owner as the direct migration identity. It owned the database, 68 base tables, two views and 12 sequences. Membership in neon_superuser was effective. CREATE, role administration, replication and BYPASSRLS were available. No destructive permission test was used. [Detailed inspection](../database/database-integrity-report.md) distinguishes PUBLIC rights, ownership and defaults.

The runtime now loads backend/.env.runtime with the restricted pooled DATABASE_URL. API startup requires skill_set_runtime and checks effective privileges before starting workers. The migration runner loads its own environment and requires MIGRATION_DATABASE_URL, an independently verified endpoint fingerprint, database name and Development mode. Owner fallback is rejected. No existing credential was printed or overwritten. Separate the files at the operating-system level according to the [runbook](../database/runtime-permissions.md).

|Gate|Before|Current evidence|
|---|---|---|
|SKS-BUG-007 / P13-063|68 of 68 tables truncatable|Owner failed read-only contract. Scoped grants applied, 0 of 68 tables truncatable. Live restricted login verified on 28 December 2026|
|Schema and database creation|Allowed|Permanent DDL and ownership denied. PUBLIC TEMPORARY retained by user decision on Development|
|Migration access|Shared owner settings|Separate tool configuration prepared. No migration executed|
|Payment and audit records|Owner can rewrite history|Applied grant plan protects immutable receipts and events, restricts financial updates by column|
|SKS-PAY-001|Dedicated Test secret missing|Private setup and genuine Test delivery pending|
|SKS-PAY-002|Expiry disabled|Remains disabled by request|
|Formal coverage|Source documents absent|No approved FRD, PRD or RTM identified in project or named attachments. [Provisional inventory](../audits/requirements-coverage.md) remains in force|

## Evidence

* The baseline permission query ran on the verified non-default Development endpoint inside a read-only transaction. Failure was expected on the existing owner. The user authorized the SQL-created role with no password and approved scoped grants. PUBLIC remains unchanged. The new role has no administrative attributes, memberships or object ownership. It can use 11 application sequences. The owner retains migration rights. Effective permission inspection succeeded before and after commit. On 28 December the user authorized a random 32-byte initial password. The password was set over verified TLS for the existing Development role and saved in the ignored runtime URL. The actual pooled login passed db:permissions with 68 tables, zero truncatable, and the approved temporary-table exception.
* All 68 base-table counts matched before and after. All 18 aggregate integrity checks returned zero anomalies in both inspections. No unvalidated public foreign keys. Twelve migration entries. No record or schema repair.
* Syntax passed for 64 backend files. Development template import passed in Test Mode with expiry disabled. ESLint, production frontend build and Git whitespace checks exited 0. Vite transformed 2,360 modules. Template configuration cannot establish real runtime connectivity.
* Git credential-pattern review covered 41 changed files with zero flags, and found zero sensitive tracked paths. All 107 local Markdown and SQL link targets resolved. No staged paths.
* On 28 December the API returned live and ready with database connected. Vite returned HTTP 200 and proxied readiness successfully. No authenticated walkthrough, automated test suite, browser automation, provider transaction, public tunnel or deployment. No commit or push. Phase 14 remains excluded.

## Manual acceptance order

1. Start at section 2 of the [runtime handoff](../database/runtime-permissions.md). The role already exists. Password initialization and pooled configuration are complete. Do not repeat them. Keep owner credentials private and separate.
2. Run `npm.cmd run db:permissions -w backend` from the root. Require success and zero truncatable tables. Confirm restricted role ownership, membership, exact update rights, permitted cleanup, no migration history access and required application reads and inserts. Check live and ready and follow the runbook in separate profiles. Record P13-063 and P13-065 separately.
3. Configure [Razorpay Test callbacks](../security/security-audit.md) privately at POST /api/v1/webhooks/razorpay. Require an approved public HTTPS endpoint and explicit authorization for Test payments. Demonstrate capture, duplicate, stale, mismatch and refund cases with one entitlement and no repeated revenue. No real delivery has been observed.
4. Keep RESERVATION_MINUTES unset. Before enabling, approve a positive duration and review the late-payment policy. Verify timeouts, worker restart, concurrent last-seat requests, full and expired batches, delayed capture, provider failure and paid-seat preservation. A local timer alone cannot release a seat. No automatic refund. Use P13-019–023 in the [workbook](../testing/phase-13.md).
5. Supply the approved FRD v1.0, PRD and traceability matrix. The supplied counts of 409 requirements and 34 business rules cannot establish exact coverage. Complete the manual walkthrough and [release gates](../deployment/production-readiness-checklist.md) before any deployment review.

## Implementation files

Backend changes cover package.json, .env.example, scripts/migrate.js, scripts/check-runtime.js, scripts/runtime-grants.sql, scripts/runtime-permissions.sql, src/config/database.js, src/config/env.js, src/server.js and src/modules/payments/routes.js. The batch allocation lock now targets mutable rows while retaining the shared capacity lock and enrollment checks. Documentation includes the linked runbook, security audit, integrity report, [bug register](../bugs/bug-register.md), release checklist, [Phase 13 report](phase-13-report.md) and ReadMe.md.
