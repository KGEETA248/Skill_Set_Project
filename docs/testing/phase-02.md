# Phase 02 setup and manual worksheet

Run from F:\Skill_Set_Project using PowerShell. Preserve both local environment files. Do not paste private values into chat, reports or screenshots.

## 1. Start development

Use Node 24 LTS or the installed Node 26 and npm 11. Stop older servers before installing. Run `npm.cmd ci` if dependencies are missing. The development schema has already been applied. Do not run migrations on startup.

Keep backend/.env private. Compare keys against backend/.env.example. Keep the existing pooled and direct settings. Use NODE_ENV=development, APP_ORIGIN=http://localhost:5173 and PORT=5000. Store a random secret of at least 32 bytes in a protected secret store. To start without writing a secret to disk, run the following in a fresh PowerShell terminal. The assignment captures the value without displaying it.

```powershell
$env:SESSION_SECRET = node -p "require('node:crypto').randomBytes(48).toString('hex')"
npm.cmd run dev
```

Keep that terminal for restarts. A new secret invalidates previous signed cookies. Do not place secrets in VITE_ variables. Without a configured session secret the account routes return 503 while the public UI and health routes remain available. Production requires HTTPS and a stable secret. The default fixed lifetime is 60 minutes. SESSION_COOKIE_NAME, SESSION_MINUTES, VERIFY_MINUTES and RESET_MINUTES override defaults. Allowed minute values range from 1 to 10080.

## 2. Gmail SMTP and manual delivery checks

1. Use a Gmail account authorized for development. Enable 2-Step Verification and create a dedicated [Google app password](https://support.google.com/accounts/answer/185833). If account policy prevents this, ask the account administrator. Do not disable security controls or use the normal sign-in password.
2. In the existing private backend/.env, keep unrelated settings. Set SMTP_HOST=smtp.gmail.com, SMTP_PORT=465 and SMTP_SECURE=true. Set SMTP_USER to the full Gmail address and SMTP_PASSWORD to the app password. Blank credential fields disable delivery. Both fields must be supplied together. The sender uses SMTP_USER with the display name Skill Set. Legacy MAIL_FROM is ignored. Never share these values or put them in frontend configuration.
3. Confirm APP_ORIGIN matches the browser address. Stop the previous processes and restart with `npm.cmd run dev` in a fresh terminal so old shell SMTP overrides do not take precedence. The server uses [Nodemailer implicit TLS](https://nodemailer.com/smtp) on port 465. No local mail capture service is required.
4. Register a fresh development student at http://localhost:5173/register using a real inbox you control. Check Inbox and Spam for “Skill Set · Verify your email”. A 202 response alone does not establish delivery. Confirm login is blocked before verification. Request a resend, check the older link fails, then open the newest message on the development machine, confirm verification and sign in. Reopen the used link and confirm it is rejected.
5. Sign out and open /forgot-password. Request a reset for the verified address. Open “Skill Set · Reset your password” and enter a new password twice. Confirm the old password and used reset link fail, the new password works and other sessions are revoked. Check expiration using A10 and A22. Do not record links, tokens or credentials.
6. For authentication errors check the full address and app password. For connection errors check DNS, outbound TCP 465 and TLS. For missing messages check spam, Google account alerts and sending limits. Never bypass certificate verification. Request a new link after correcting settings. The service does not queue retries.

## 3. Bootstrap one administrator

Use a second private PowerShell terminal. Confirm the pooled connection is the authorized development database. Choose a controlled email and a unique password of 15–128 characters. This command trusts the operator's email verification. It never runs at server startup.

```powershell
$env:ADMIN_NAME = Read-Host 'Administrator full name'
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$secretInput = Read-Host 'Administrator password' -AsSecureString
try {
  $env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $secretInput).Password
  npm.cmd run admin:bootstrap -w backend
} finally {
  Remove-Item Env:ADMIN_PASSWORD,Env:ADMIN_EMAIL,Env:ADMIN_NAME -ErrorAction SilentlyContinue
  $secretInput.Dispose()
}
```

The script serializes creation and refuses another administrator or a duplicate email. Do not put passwords in command arguments. Do not run it for a routine restart.

## 4. Test conventions

No cases below were run. Use isolated browser profiles for Admin, Student and Faculty. Use only synthetic development records. Base URL is http://localhost:5173. All API paths in this guide use /api/v1. A means a bootstrapped administrator. S means a verified student. F means a verified faculty account. Mail means a configured, monitored SMTP inbox. Cases marked **Pending Gmail verification** require a working inbox or an identity that depends on it. Mark them blocked if delivery is unavailable. Other cases are pending their stated prerequisites. If an expired-link or pending-account case needs a fresh record, use another unique test address. Space out tests to respect the documented limits.

For manual API cases, use a private REST client with a cookie jar at the same base URL. GET /api/v1/auth/csrf first. Keep the returned nonce private in X-CSRF-Token, set Origin to the frontend origin and Content-Type to application/json for every write. Retain the cookies, refresh the nonce after login, and use the [API reference](../api/phase-02.md) for the fields. Do not export requests, logs or cookies. Never record tokens in actual results.

For expiry checks temporarily set the corresponding process variable to 1 before restarting, issue a new link or sign in, then wait more than 60 seconds. Restore the previous setting and restart after the check. Keep the session signing secret stable.

| Test | Provisional requirement | Prerequisites | Steps | Expected | Actual | Pass/fail | Troubleshooting |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | COM-001–011 | Development settings | Start both apps per section 1. Visit / and /login. | Public site and account form load. | | | Check ports 5000 and 5173 and session configuration. |
| A02 | COM-001–011 | Running API | Open /foundation. Check connection and inspect both health URLs. | Live 200 and ready 200 only with a successful query. | | | Check pooled development settings and TLS trust. |
| A03 | BR-01–05 | Migrated development DB without Admin | Run section 3 once. Repeat with the same address. | First succeeds and second refuses. No password printed. | | | Check unique email, input lengths and branch. |
| A04 | STU-001–008 | Signed out | Open /register. Fill all fields, both checkboxes and matching password. Submit. Inspect Admin student list. | Generic 202 confirmation, one pending student with unique ID. | | | Check server config and refresh the list. |
| A05 | STU-001–008 | Pending student | Register the same email with different casing. Refresh the Admin list. | Same public response, one record only. | | | Check normalized address and rate limits. |
| A06 | PUB-06/07 | Signed out | Try missing consents, invalid email, short phone and mismatched passwords. Repeat malformed JSON fields in REST client. | Form blocks invalid input or API returns 400 with no creation. | | | Inspect required fields and nonce. |
| A07 | BR-01–05 | Signed-out REST client | Submit a complete registration with extra role ADMIN. Check response. | 400 and no privileged account. | | | Refresh CSRF and check Origin if 403. |
| A08 | BR-01–05 | Signed-out REST client | Repeat with role FACULTY using a different test address. | 400 and no Faculty creation. | | | Confirm payload includes the unexpected role key. |
| A09 | STU-001–008 | **Pending Gmail verification** · Mail and pending student | Open the latest verification message. Follow the link and confirm once. Refresh Admin list. | Active status and sign-in prompt. | | | Check Gmail delivery and request a fresh link. |
| A10 | STU-001–008 | **Pending Gmail verification** · Mail and fresh pending student | Use VERIFY_MINUTES expiry instructions. Confirm the old link. | Expired or invalid link error. Student remains pending. | | | Issue the link after restarting. |
| A11 | STU-001–008 | **Pending Gmail verification** · Mail and used link | Reopen the original email link and confirm again. | 400 invalid or used, no second activation. | | | Reopen the message rather than refreshing a stripped URL. |
| A12 | STU-001–008 | Pending student | Try correct credentials before verification. Open /student/dashboard. | Generic login failure and no protected access. | | | Use a different pending address if already verified. |
| A13 | PUB-06/07 | **Pending Gmail verification** · S | Sign in via /login. Inspect welcome text, ID and Explore Courses link. | Student dashboard reflects the signed-in identity. | | | Check email verification and account status. |
| A14 | COM-001–011 | A | Sign in with bootstrap credentials and open the profile menu. | Admin dashboard, account links and pending navigation only. | | | Confirm bootstrap succeeded and cookies are enabled. |
| A15 | ADM-024–028 | A | Open /admin/faculty/create. Enter professional data and unique temporary password. Submit, open faculty list and try the same email again. | Pending account with unique ID. Duplicate rejected with 409. | | | Check whole years, name and password lengths. |
| A16 | ADM-024–028 | **Pending Gmail verification** · Mail and pending Faculty | Verify Faculty email in a separate profile. Log in with temporary credentials. | Redirect to /change-password. | | | Check latest verification and confidential password handoff. |
| A17 | BR-01–05 | **Pending Gmail verification** · F with change required | Try /faculty/dashboard and its API. Submit incorrect current password then a valid change. | Dashboard blocked, API 403. Wrong current rejected. Valid change rotates session. | | | Check new password differs and confirmation matches. |
| A18 | COM-001–011 | **Pending Gmail verification** · F after change | Refresh /faculty/dashboard, sign out and retry old then new password. | Real name on dashboard. Only new password works. | | | Check session and activation. |
| A19 | PUB-06/07 | A | Compare incorrect password with unknown email. | Same generic 401 for both. | | | Use valid email syntax and avoid throttling. |
| A20 | COM-001–011 | **Pending Gmail verification** · Mail and A | Request recovery for Admin and unknown address. Compare responses and check mailbox. | Same 202 response, only eligible account receives a link. | | | Check transport, from address and latest request. |
| A21 | COM-001–011 | **Pending Gmail verification** · Mail and A with two sessions | Use latest recovery message in a separate profile. Enter matching new password and refresh existing sessions. | Redirect to login, no automatic login, old sessions revoked. | | | Check latest link and password length. |
| A22 | COM-001–011 | **Pending Gmail verification** · Mail and A | Use RESET_MINUTES expiry instructions. Attempt reset. | Expired link rejected. Existing password unaffected. | | | Verify short expiry applied before issue. |
| A23 | COM-001–011 | **Pending Gmail verification** · Mail and used reset link | Reopen the used link and try another password. | 400 and no second update. | | | Check original message and link limit. |
| A24 | COM-001–011 | A in two profiles | Change password in one. Refresh the other. Try the previous password. | Confirmation and fresh session in first. Other session and previous password fail. | | | Confirm current password and distinct new value. |
| A25 | COM-001–011 | A | Sign out. Inspect cookie removal, press Back, request /api/v1/auth/me. | Login required, cookie cleared and identity returns 401. | | | Check logout response and proxy. |
| A26 | COM-001–011 | A | Sign in and reload the dashboard in the same profile. | Restored session with same name and role. | | | Check cookie settings and stable session secret. |
| A27 | COM-001–011 | A | Use SESSION_MINUTES expiry instructions. Leave dashboard open and reload after expiry. | Sign-in prompt with expired-session notice. | | | Sign in again after applying shorter lifetime. |
| A28 | BR-21/26/27/30 | Signed out | Visit each role dashboard, profile and /admin/faculty/create directly. | Login required without private data. | | | Use a clean browser profile. |
| A29 | COM-001–011 | Signed out | Request GET /api/v1/admin/faculty and /api/v1/me/profile. | 401 with safe JSON. | | | Verify session config if 503. |
| A30 | BR-21/26/27/30 | **Pending Gmail verification** · S and F | Try other role dashboards and GET /api/v1/admin/students. Attempt a Faculty creation via REST as Student. | UI redirects to own role and APIs deny with 403. | | | Check which cookie jar is active. |
| A31 | STU-001–008 | **Pending Gmail verification** · S and F | Edit name and phone in each profile. Reload. Inspect role, ID, email and qualifications. | Allowed edits persist. Restricted fields read-only. | | | Check phone format and session expiry. |
| A32 | COM-001–011 | A | PATCH /me/profile with fullName and extra role or email. Repeat with another user ID. | 400, no account reassignment or email change. | | | Check nonce and use strict object fields. |
| A33 | ADM-031/032 | **Pending Gmail verification** · A and S | Deactivate S in Admin student list. Try signing in as S. Try status change on pending record. | Inactive sign-in fails. Pending record has no toggle. | | | Check target is verified and non-Admin. |
| A34 | ADM-031/032 | **Pending Gmail verification** · A and F signed in | Deactivate F, request protected data in the old session, reactivate F and repeat. Then sign in again. | Old session remains invalid even after reactivation. Fresh login succeeds. | | | Use separate cookie jars and reload. |
| A35 | COM-001–011 | Fresh rate window | Manually submit eleven incorrect login attempts within 15 minutes. | Eleventh request returns 429 with retry guidance. | | | Wait for reset if earlier cases consumed the limit. |
| A36 | COM accessibility | **Pending Gmail verification** · A then S and F | At 320 and 768 px open menu, tab through controls, toggle password visibility, edit profile and log out. | Readable content, visible focus and accessible controls without horizontal scroll. | | | Check viewport and 200% zoom. |
| A37 | PUB-01–13 | Public site | Revisit home, course filters, demos, /faculty and /faculty/maya, FAQ, prototype forms and draft pages. Repeat Phase 01 guide except old placeholders. | Public pages preserved. /login and /register now show forms. | | | Check static assets and refresh routing. |
| A38 | COM security | Project root | Run git status -sb -uall and git check-ignore backend/.env frontend/.env. Inspect git diff --cached --name-only. | Phase 02 changes unstaged, real environment files ignored. | | | Stop before staging if unexpected files appear. |
| A39 | COM security | A in REST client | PATCH own profile with missing nonce, then a wrong Origin, then proper headers. | First two requests 403. Valid request reaches validation. | | | Use correct origin and fresh nonce. |
| A40 | STU-001–008 | **Pending Gmail verification** · Mail and pending student | Request verification again. Compare old and latest links in order. | Only latest verifies. No account details in resend response. | | | Check message times and combined throttling. |
| A41 | COM security | A | Inspect cookie attributes and browser storage without copying values. Inspect sanitized server logs after malformed requests. | HTTP-only SameSite Lax expiring cookie, no auth values in localStorage or logs. | | | Check production Secure separately under approved HTTPS deployment. |
