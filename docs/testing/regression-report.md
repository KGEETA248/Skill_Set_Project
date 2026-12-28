# Phase 13 regression

Manual regression remains pending by user preference. Start with Admin Payments and verify the existing transaction, original receipt, current course entitlement and batch. No new payment without approval. Next compare seat totals between checkout, batch management and reports. Exercise webhook replay and interrupted reconciliation only after configuration. Recheck authorization after deactivation, archived content and cross-batch changes. Then validate four reminder types, email opt-out, grants, private attachments and historical certificates. Run the [journeys](phase-13.md) and retain results against the [original IDs](master-test-inventory.md).

Technical evidence covers endpoint health, static compilation, SQL preparation and aggregate data checks. No UI or financial regression verdict. SKS-BUG-007 remains a release gate. See [ledger](manual-test-results.md).
