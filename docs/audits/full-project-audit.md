# Phase 13 initial audit · 24 December 2026

Read-only baseline before remediation. Phase 12 had six modified and twelve new files, none staged. The 18-path credential pattern check was clear before and after staging. Ignore rules cover local environment files, uploads, private storage, dependencies and builds. Templates only were tracked. Local checkpoint 661bd5abad1bb946f40aa9d0938b400bb6d39c09 follows 378d4b7 on phase/12-dashboards-analytics-reports. Clean switch to phase/13-integration-stabilization. No functional signoff.

## Scope and evidence

Surveyed source trees, manifests and workspace lock (454 entries including root), environment examples, architecture, ReadMe, phase reports, worksheets and prior QA log. Followed route registration through session and role middleware into module queries, file delivery, SMTP queue, payment gateway and scheduled workers. Reviewed migrations against Development. Static review is selective. Visual behavior, dead controls, device layout, keyboard traversal, provider callbacks and role journeys require observation.

* Confirmed SKS-PAY-001. Raw JSON before parser at POST /api/v1/webhooks/razorpay, HMAC and event key exist. Dedicated secret absent. Failed attempts ignored. Capture checks payment but independent order verification varies by entry point. See [validation](https://razorpay.com/docs/webhooks/validate-test/) and [order payments](https://razorpay.com/docs/api/orders/fetch-payments/).
* Confirmed SKS-PAY-002. Checkout orders uniquely constrain student and course. All rows consume seats forever in checkout, batch edits, allocation and reporting. No expiry or provider-aware reclaim. Releasing by age alone risks late payment loss.
* Confirmed SKS-PAY-003. Fixed paise and expiry enforced. No Admin editor, start or usage ceiling. Preserve snapshots and serialize with checkout.
* Confirmed SKS-PAY-004. Student refresh exists. Admin history lacks provider action and durable transition evidence. Never infer mode for old captures.
* SKS-BUG-005. Reminder engine has a single offset per activity and reuses assignment timing. Dedupe omits offset. Past triggers could enter the queue on enablement. Keep opt-in.
* SKS-BUG-006. Analytics lacks material access facts, failure attempts and reconciliation outcomes. Separate prospective data from historic totals.
* SKS-BUG-007. Runtime Development principal can CREATE and TRUNCATE. Separate runtime and migrator privileges before production with approval. No permission change here.
* Risk areas include repeated notification polling against a shared request limit, full payment history responses, aggregate reporting cost, private disk durability, scanner availability and mail retry delivery. No timing measurements or confirmed exploits. Public enquiries and legal copy need an approved destination, retention and wording. No substitute submissions.
* Prior fixes 001–004 require regression. Identity, course hierarchy, batch scopes, protected learning, library, assignments, assessments, private messaging, support and earned certificates require independent account checks. No new confirmed failure in those paths from this review.

Development has 11 migrations through certificates. Fifteen aggregate anomaly queries returned zero matches. No pending unpaid orders at inspection. No repair proposed. Approved 409 requirements and 34 rules unavailable. See [coverage](requirements-coverage.md), [register](../bugs/bug-register.md) and [release report](../phase-reports/phase-13-report.md) for subsequent work.
