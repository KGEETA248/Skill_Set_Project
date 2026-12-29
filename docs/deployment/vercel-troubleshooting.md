# Preview database troubleshooting

A 503 with API unavailable means the function failed to initialize. Search the protected server logs for the startup category. The prior invalid_runtime_database_url category grouped multiple validation failures.

|Code|Check|
|---|---|
|RUNTIME_DB_URL_MISSING|DATABASE_URL saved for Preview on this project|
|RUNTIME_DB_URL_WHITESPACE or RUNTIME_DB_URL_QUOTES|Paste only the URI without wrapping spaces or quotes|
|RUNTIME_DB_URL_SYNTAX or RUNTIME_DB_URL_ENCODING|Copy the full URI from Neon Connect as provided|
|RUNTIME_DB_USER_MISSING or RUNTIME_DB_ROLE_MISMATCH|Select skill_set_staging_runtime|
|RUNTIME_DB_PASSWORD_MISSING|Include the role password|
|RUNTIME_DB_NAME_MISMATCH|Select skill_set_staging|
|RUNTIME_DB_HOST_MISMATCH|Enable pooling for the authorized staging endpoint|
|RUNTIME_DB_TLS_REQUIRED|Use sslmode=require or sslmode=verify-full|
|RUNTIME_TEMPORARY_PRIVILEGE|Use the restricted staging database|

Keep the full URI and password private. Check for branch overrides before redeploying.

## Manual verification

Use the protected Preview URL. Confirm liveness, readiness, homepage, login and public catalogue. Sign in privately with separate approved staging Admin, Faculty and Student accounts. Open each dashboard, refresh to confirm session persistence, then sign out. Check catalogue and course details. Verify Razorpay Test Mode only if the feature gate and authorized Test configuration are available. No checkout transaction is needed for this check. A fresh staging schema has no accounts by default.
