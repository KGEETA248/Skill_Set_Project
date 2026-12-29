# Consolidated issue register

Four carried fixes, four payment items and three new findings. Priority P1 for High, P2 for Medium. No confirmed Critical or Low issue in this register. Symptoms describe the baseline. FIX IMPLEMENTED entries remain MANUAL VERIFICATION PENDING unless a separate gate is listed. A, F and S mean Admin, Faculty and Student. File references are relative to the relevant backend or frontend module. Numeric tests use P13 unless otherwise named.

## SKS-BUG-001 · Admin bootstrap · A

Phase 02 · High · P1 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Run bootstrap without Admin environment input. Expected actionable configuration error. Undefined validation hidden by catch. Retain sanitized diagnostics. Review scripts/bootstrap-admin.js. Verify with 005.

## SKS-BUG-002 · Publication · A

Phase 03 · Medium · P2 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Open incomplete draft. Expected specific missing checks. Generic 409 obscured rules. Keep server readiness and correction links. Review courses/readiness.js, admin/Publication.jsx. Verify with R01–R10.

## SKS-BUG-003 · Checkout · S

Phase 04 · High · P1 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Quote course without open capacity. Expected clear eligibility and no oversell. Seat availability issue reported, original mechanism unconfirmed. Recheck open batch and atomic hold. Review payments/routes.js. Verify with 022–023.

## SKS-BUG-004 · Allocation · A S

Phase 04 · High · P1 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Pay then open My Courses before allocation. Expected admin can consume hold once. Allocation pending without complete management flow. Retain revisions, move validation and batch display. Review payments/routes.js, admin/StudentSeats.jsx. Verify with Phase 04 allocation.

## SKS-PAY-001 · Webhook · A S

Phase 04 · High · P1 · BLOCKED

Check callback configuration and failed delivery. Expected signed idempotent test event. Secret absent and failed event ignored. Set dedicated secret privately and verify delivery. Review app.js, payments/routes.js, gateway.js. Verify with 013–018.

## SKS-PAY-002 · Reservation · A S

Phase 04 · High · P1 · DEFERRED WITH APPROVAL

Abandon checkout then inspect capacity. Expected safe reclaim after verified abandonment. All orders counted forever. Use durable due lease and provider check. Enable only on approval. Review payments/review.js, courses/read.js, manage.js, analytics/facts.js. Verify with 019–023.

## SKS-PAY-003 · Coupons · A S

Phase 04 · Medium · P2 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Open Admin Payments to edit a code. Expected manage course offers and limits. No editor, starts or limits. Enforce locked fixed discount and immutable checkout values. Review payments/controls.js, Controls.jsx, routes.js. Verify with 024–028.

## SKS-PAY-004 · Reconciliation · A

Phase 04 · High · P1 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Inspect unconfirmed order. Expected provider review with evidence. Only Student refresh available. Record verified transitions and uncertain outcomes. Review payments/review.js, history.js, Payments.jsx. Verify with 021, 029–031, 064.

## SKS-BUG-005 · Reminders · All

Phase 10 · Medium · P2 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Configure two offsets and different revised deadline. Expected independent future triggers. Single offset and shared setting. Offset-aware dedupe and suppression. Review config/env.js, communication/worker.js, recipients.js. Verify with 043–046.

## SKS-BUG-006 · Event reporting · A F

Phase 12 · Medium · P2 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

Inspect failures, reviews and material views. Expected recorded scoped events. Source facts absent. Collect prospective events only. Review learning/routes.js, analytics/catalog.js, Reports.jsx. Verify with 052–055, 062.

## SKS-BUG-007 · Runtime privileges · operations

Phase 13 · High · P1 · VERIFIED on Development

25 December follow-up. Confirmed the pooled and direct connection identities match, with ownership of all 68 tables and effective neon_superuser membership. Scoped grants applied on Development. Zero of 68 tables truncatable for the new role. PUBLIC temporary-table permission retained with approval. Startup enforcement implemented. P13-063 passed on 28 December 2026 with the actual runtime login and zero truncatable tables. See [runbook](../database/runtime-permissions.md).

Inspect CREATE and TRUNCATE privileges. Expected separate least-privilege role. Development connection has broad rights. Restricted login cutover complete. Review config/database.js, scripts/migrate.js, database grants. Verify with 063.

## SKS-BUG-008 · Payment session revalidation · Admin and Student

Phase 13 · High · P1 · FIX IMPLEMENTED · MANUAL VERIFICATION PENDING

During a Test Mode provider lookup, revoke the initiating session before the response returns. Expected the user-initiated transaction to reject the stale session. Static review found that the previous actor lock committed before the actual update, and binding and direct verification lacked a final actor check. Revalidate under the transaction that binds a provider order, records failures, settles or records an unpaid review. Files under backend/src/modules/payments include gateway.js, routes.js and review.js. Independent signed callbacks and scheduled reconciliation remain server operations. Verify with P13-065.

SKS-PAY-001 and SKS-PAY-002 contain code changes with additional configuration gates. SKS-BUG-007 verified on Development. Preserve historical QA evidence and append the date and reviewer for each future transition.

## SKS-DEP-001 · Preview database startup

The Preview 503 reached the API function and failed the runtime URL guard before PostgreSQL authentication. The old log category grouped URI, role, database and password issues. Strict endpoint and TLS validation plus sanitized per-check codes clarify the failure. Staging login and grants passed Neon inspection. Vercel readiness remains pending.
