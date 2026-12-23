# SKS-BUG-001 · Initial Admin bootstrap failure

**Severity:** High  
**Status:** Fix implemented. Manual verification pending.

## Diagnosis

The reported ADMIN_EMAIL invalid_type was raised by Zod before password hashing or database access. Environment variables are strings when present. An absent field reaches the required string schema as undefined. A blank or malformed string produces a format failure instead. The previous catch block printed diagnostic properties such as database error codes that were unavailable at this step.

The inspected process and backend/.env had none of the three Admin keys and no similarly named Admin keys. The original terminal's history is unavailable, so the precise reason the email was missing there cannot be established. PowerShell variables without the env: prefix or variables set in a different terminal are not inherited by npm. There was also no project-root command forwarding to the backend. The observed Zod error indicates the backend script did run on the reported attempt.

The backend package runs Node with --env-file-if-exists=.env from the backend workspace. Node retains inherited values over file settings. See [Node environment loading](https://nodejs.org/api/cli.html#--env-filefile) and [npm run](https://docs.npmjs.com/cli/v11/commands/npm-run/). The database service uses the pooled URL from backend/.env. A read-only check confirmed connectivity to the Development target, SELECT and INSERT on users, INSERT on audit_logs, the unique email constraint and no existing administrator at inspection time. These findings do not prove an insert succeeded.

## Scope and safeguards

Reviewed the original backend/scripts/bootstrap-admin.js, backend/src/common/auth.js, backend/src/config/database.js, backend/src/config/env.js, backend/package.json, package.json, backend/.env.example, private configuration presence, backend/src/db/migrations/1780000000000_auth.js including users, docs/testing/phase-02.md, docs/phase-reports/phase-02-report.md and architecture.md.

Changed only the bootstrap script, the root package.json forwarding command, the Phase 02 testing guide and this report. No new dependency or schema change. Nodemailer, Gmail settings and real environment files remain untouched.

Interactive input stays in the short-lived Node process. Password echo and readline history are disabled. The child clears bootstrap environment keys and closes the terminal interface and pool on completion or failure. A child cannot clear environment variables in its parent shell. For externally supplied credentials use the cleanup procedure below. No password belongs in a permanent environment file.

The shared Zod rules trim the name, normalize email by trimming and lowercasing, and require a nonblank password of 15–128 characters. The shared Argon2id helper creates the hash. The transaction still takes advisory lock 704202, checks for any Admin, inserts an active verified account and writes admin.bootstrap before commit. The success message follows commit. Errors use fixed messages for missing fields, invalid input, mismatch, existing Admin, duplicate email, connection, permissions, schema, hashing and unexpected failures. No raw errors or credential values are printed.

## Manual verification · all pending

1. Open a **fresh** PowerShell terminal in VS Code. Use the existing development configuration. Confirm you are authorized to create the first Admin and control the email address. Bootstrap trusts this verification and sends no email.
2. Run the following from the project root.

```powershell
Set-Location 'F:\Skill_Set_Project'
npm.cmd run admin:bootstrap
```

3. Enter your full name (2–120 characters), your email, then a unique 15–128 character password twice. Press Enter after each answer. Password typing shows no characters. Ctrl+C cancels during input. Do not paste all answers at once.
4. Expect **Initial administrator created. Sign in at /login.** Check `$LASTEXITCODE` immediately. Expect zero. On connection interruption inspect Neon before retrying. If stale environment inputs prevent prompts, force guided entry with `npm.cmd run admin:bootstrap -w backend -- --interactive`. If already in the backend directory, use `npm.cmd run admin:bootstrap -- --interactive`.
5. In Neon SQL Editor select Skill_Set → Development and the same database used by the app. Run only this read-only query. Expect one row with ADMIN, ACTIVE and both booleans true. Do not share private data.

```sql
SELECT u.role, u.status, u.verified_at IS NOT NULL AS verified,
       EXISTS (SELECT 1 FROM audit_logs a
               WHERE a.target_id = u.id AND a.event = 'admin.bootstrap') AS audited
FROM users u
WHERE u.role = 'ADMIN';
```

6. From the root run `npm.cmd run dev`. Open http://localhost:5173/login. Enter the credentials you just created. Expect redirection to /admin/dashboard and the Admin navigation. If login fails, check /foundation, session configuration and the exact origin.
7. To check duplicate protection, use another terminal at the root and repeat the guided command with the same inputs. Expect a nonzero exit and an existing-administrator message. Rerun the SELECT to confirm one unchanged Admin. Do not delete or alter that account. The existing-Admin check takes priority over duplicate email.
8. Optional negative checks before first creation: Enter a blank name, malformed email, short password or mismatched confirmation one at a time. Expect a specific field or mismatch message with no account created. Only if an existing non-Admin development email is available before bootstrap, using that already registered address should return a duplicate-email message without changing its role.

## Existing environment-based mode

The existing backend command still accepts ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from a protected parent process. If only some are provided, missing fields are reported. For a private PowerShell session that needs this mode, use the following **instead of** interactive setup. Use an isolated terminal. The finally block removes temporary variables on success, cancellation or failure.

```powershell
Set-Location 'F:\Skill_Set_Project'
$secretInput = $null
try {
  $env:ADMIN_NAME = Read-Host 'Admin full name'
  $env:ADMIN_EMAIL = Read-Host 'Admin email'
  $secretInput = Read-Host 'Admin password' -AsSecureString
  $env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $secretInput).Password
  npm.cmd run admin:bootstrap -w backend
} finally {
  Remove-Item Env:ADMIN_NAME,Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  if ($null -ne $secretInput) { $secretInput.Dispose() }
}
```

No bootstrap execution, database write, migration, browser automation or automated test was performed for this fix. User confirmation of interactive input, creation, audit, login and duplicate protection remains pending. No commit or push. Phase 04 remains out of scope.
