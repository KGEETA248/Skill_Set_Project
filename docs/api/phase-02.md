# Phase 02 API

All paths below start with /api/v1. Use the Vite origin at http://localhost:5173 in development. Cookies travel on same-origin requests. POST and PATCH require JSON, a matching Origin and X-CSRF-Token from GET /auth/csrf in the same browser session. Fetch a fresh nonce after sign-in or password change. State-changing actions use explicit submission, including links opened from mail.

Success is JSON with a data property. Identity means id, fullName, email, role, mustChange and applicable studentId or facultyId. Account lists return only id, fullName, email, role, status and accountId. Errors contain error.code, error.message, error.details and requestId. No secret is returned by identity endpoints.

| Method and path | Access | JSON body | Success |
| --- | --- | --- | --- |
| GET /auth/csrf | Public | None | 200 csrf nonce |
| POST /auth/register | Signed out | fullName, email, phone, password, confirmPassword, terms and privacy both true | 202 generic message including duplicates |
| POST /auth/login | Public | email, password | 200 identity, regenerated cookie |
| GET /auth/me | Signed in including first login | None | 200 identity |
| POST /auth/logout | Session with CSRF | Empty object | 200 message, destroyed session and cleared cookie |
| POST /auth/verify-email | Public | token | 200 message |
| POST /auth/resend-verification | Public | email | 202 generic message |
| POST /auth/forgot-password | Public | email | 202 generic message |
| POST /auth/reset-password | Public | token, password, confirmPassword | 200 message, no automatic login |
| POST /auth/change-password | Signed in including first login | currentPassword, password, confirmPassword | 200 identity and fresh session |
| GET /me/profile | All cleared roles, self only | None | 200 identity, phone and professional fields where applicable |
| PATCH /me/profile | Self only | fullName plus phone for Student and Faculty, fullName alone for Admin | 200 message |
| POST /admin/faculty | Admin | fullName, email, phone, qualification, experience, specialization, optional biography, temporaryPassword | 201 message |
| GET /admin/faculty and GET /admin/students | Admin | None | 200 list for the requested role |
| PATCH /admin/users/:id/status | Admin | status ACTIVE or INACTIVE, UUID path identifies a verified non-Admin | 200 message and target sessions revoked |
| GET /admin/dashboard | Admin | None | 200 identity |
| GET /faculty/dashboard | Faculty | None | 200 identity |
| GET /student/dashboard | Student | None | 200 identity |

## Validation and failure behavior

Strict object schemas reject additional fields on registration, login, link, profile, creation and status requests. Names, qualifications and specializations are 2–120 trimmed characters. Email is trimmed and lowercased with 254 character maximum. Phone is 7–15 digits with optional leading plus. Experience is an integer 0–100, biography at most 2,000 characters. New passwords use 15–128 characters, cannot be whitespace only, and require matching confirmation except temporary passwords. A change must differ from the current password. Link input is 64 lowercase hexadecimal characters. The development settings and validation limits are implementation defaults pending policy review.

400 invalid input, malformed JSON, current password failure or expired/reused link. 401 invalid login or expired/revoked session. 403 failed origin, nonce, role, sign-out requirement or first-login restriction. 404 unknown route. 409 duplicate faculty email or invalid status transition. 413 body over 100 KB. 415 unsupported encoding. 429 throttled. 500 unexpected error. 503 unavailable configuration or database health dependency. Responses never include reset links, verification digests or password hashes.

Per process and IP, 15-minute windows allow 300 requests across account routes, 10 per login, registration and change route, 12 combined link actions and 30 faculty creations. Local proxy users may share an IP. Before scaling configure a shared limiter and trust only the real proxy topology. No wildcard CORS. Production requires HTTPS and a secure request as seen by Express. Configure the trusted TLS terminator before deployment. No production rollout is included.

Implementation references include [Express session](https://expressjs.com/en/resources/middleware/session.html), [connect-pg-simple](https://github.com/voxpelli/node-connect-pg-simple), [node-argon2](https://github.com/ranisalt/node-argon2), [Zod](https://zod.dev/basics), [Nodemailer](https://nodemailer.com/smtp), [express-rate-limit](https://express-rate-limit.mintlify.app/reference/configuration), [node-pg-migrate](https://salsita.github.io/node-pg-migrate/api), [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
