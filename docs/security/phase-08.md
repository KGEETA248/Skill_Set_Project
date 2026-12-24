# Assessment controls and provisional policies

The API uses existing session verification, role and password-change controls, origin and CSRF checks, throttling, Zod, parameterized values and the shared account and academic write locks. Faculty must own the item and retain matching teaching authority. A batch-only grant cannot target all enrolled Students. Student access joins the authenticated account, verified payment, unexpired enrollment and a matching actual batch allocation when restricted. Reservations alone never suffice. Development Test Mode enrollments remain valid. The existing schema has no independent revoked flag. Existing account status and enrollment validity control access.

## Time and concurrency

Start and deadline are stored in PostgreSQL. Deadline is the earlier of scheduled close and start plus duration. Late entry never extends the window. Local display uses browser timezone and a monotonic countdown anchored to server timestamps. Refresh or login again and choose Continue. Start only after explicit confirmation. An attempt is locked when saving or finalizing. Answer writes require the current revision and a database clock before expiry. Stale writes cannot overwrite later saves.

A Development backend sweep every 15 seconds and dashboard reconciliation lock up to 50 due rows at a time with SKIP LOCKED. Expiry and manual submission share one finalization function. No browser is required. During a backend outage deadlines remain in the database. Processing catches up after restart or a subsequent request. A production scheduler, monitoring and load testing remain outstanding.

The UI debounces changes, retries recoverable save failures and warns on unsaved navigation. Unsaved browser edits are not durable. Reloading, logging out or timing out can lose them. Only committed answers count. After a conflicting edit reload to get server state. A delayed countdown or browser clock change cannot extend server acceptance.

## Scoring and privacy

Whole positive marks, integer totals and optional quiz threshold. Exams require an explicit threshold. Pass includes equality. Percentages display to two decimals. Single and Boolean require the correct choice. Multiple requires exact set equality. No partial or negative objective credit. Empty answers earn zero. Nonempty Short and Descriptive answers are manually evaluated because no deterministic short-answer rule was approved. No code execution or AI grading.

Student attempt responses omit keys, models and draft grades. Before release only status is visible. After closure, authorized Faculty may release completed grades and optionally objective keys and explanations. Avoid reusing disclosed prompts as new bank entries. Checks compare question IDs, not semantic duplicates. Previously released grades remain visible while corrections are being prepared. Staff monitoring excludes live answers. Activity records stay in the assessment module for future notification integration. No surveillance, proctoring, lockdown or guarantee against copying.

The shared request-size and rate limits apply. Use modest papers and written answers. A large full-answer payload may fail. Keep testing material private and verify Saved before leaving. No additional credentials or external services required.
