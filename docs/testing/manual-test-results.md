# Manual result ledger · Development

24 December 2026. User deferred interactive walkthrough after login was opened. No authenticated Phase 13 observations. No automated suites or browser scripts. [Earlier evidence](phase-09-10-manual-test-results.md) remains separate.

|Case|Result|Evidence and scope|
|---|---|---|
|P13-001|NOT TESTED|Both listeners already running. GET /login returned 200. No cold startup observed|
|P13-002|PASS|Direct local health request returned live|
|P13-003|PASS|Direct local readiness request returned ready|
|P13-004|PASS|Direct review of tracked paths, ignore rules and 18 staged paths, no credential pattern hit|
|P13-005–012|NOT TESTED|Separate role sessions pending|
|P13-013–018|BLOCKED|Secret, endpoint and approved Test events needed|
|P13-019–021|BLOCKED|Automatic release disabled by user, timed fixtures pending|
|P13-022–057|NOT TESTED|Require authorized fixtures and manual walkthrough|
|P13-058|PASS|Direct read-only aggregate checks in database report. Limited to the listed baseline queries|
|P13-059|PASS|Observed production build exit 0|
|P13-060|BLOCKED|Release gates listed in deployment checklist|
|P13-061–062|NOT TESTED|No callback or file exercised|
|P13-063|PASS|Original pooled owner had CREATE and TRUNCATE. On 25 December the new role passed catalog checks for permanent DDL and TRUNCATE. PUBLIC TEMPORARY retained by approval. 28 December retest after initial failure passed using the authenticated restricted pool. 68 tables, zero truncatable, no permanent DDL. SKS-BUG-007|
|P13-064|NOT TESTED|Authorized recovery fixture needed|

65 cases, 6 direct technical passes, 0 current failures, 10 blocked, 49 not tested. P13-065 remains NOT TESTED pending authorized interactive review. No business journey passed on this evidence. J01–J11 NOT TESTED. New rows must record case, time, role, expected, actual, sanitized evidence and linked issue.
