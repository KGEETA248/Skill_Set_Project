# Phase 09 and 10 · Manual QA execution log

**In progress · 24 December 2026 · Development only**

Branch `phase/09-10-communication-notifications-support`. The existing uncommitted implementation is the baseline. Chrome role windows became accessible through selected Windows accessibility controls after preflight. No full desktop screenshots are used. Distinguish direct technical checks (D), user-confirmed observations (U) and sanitized screenshots (S). No credentials, tokens, cookies or private account data in evidence.

## Direct preflight

| ID | Check performed | Observation |
|---|---|---|
| D01 | Git status, local time and non-secret settings, 13:32 IST | Expected branch. Development, Razorpay Test Mode, frontend origin http://localhost:5173. No server restarted. |
| D02 | GET http://localhost:5173/ | HTTP 200. Rendered homepage still requires manual review. |
| D03 | GET http://localhost:5000/api/v1/health/live | HTTP 200, live |
| D04 | GET http://localhost:5000/api/v1/health/ready | HTTP 200, ready, database connected |
| D05 | Non-default Neon Development branch, read-only aggregate for Java Full Stack and First Batch | One eligible subject, one eligible Student, one assigned Faculty and one active Admin meeting the account preconditions. Account ownership and QA designation require user confirmation. No same-batch peer identified. |
| D06 | Before any QA activity, aggregate outbox and inbox counts | Zero jobs and zero notices. No evidence of a historical flood. Admin UI check for P10-064 pending. |
| D07 | Configuration and delivery audit | No assignment, exam or access reminder lead configured. No opt-ins recorded for doubt, chat, support or announcement mail at preflight. Gmail receipt, retries and failure handling unverified. |
| D08 | Reviewed both guides, both phase reports, combined report, API references and notification operations | 42 Phase 09 and 68 Phase 10 cases. Existing SMTP transport separate from optional alerts. No technical preflight included in functional pass counts. |

## Baseline tracking

Consult [Phase 09](phase-09.md) and [Phase 10](phase-10.md) for each ID, role, preconditions, feature, planned steps, expected result, actual result and status. Each BLOCKED or NOT TESTED row has no completed steps and no associated defect unless an observation below says otherwise. The dashboard counts are a starting snapshot.

| Scope | Total | Executed | PASS | FAIL | BLOCKED | NOT TESTED |
|---|---:|---:|---:|---:|---:|---:|
| Phase 09 | 42 | 1 | 1 | 0 | 1 | 40 |
| Phase 10 | 68 | 0 | 0 | 0 | 14 | 54 |
| Combined | 110 | 1 | 1 | 0 | 15 | 94 |

Pass rate among completed cases so far is 100% (1/1). Approval recommendation deferred until the manual walkthrough.

## Manual observations

| Case | Role | Steps performed | Actual observation | Evidence | Bug |
|---|---|---|---|---|---|
| P09-001 | Student | User signed in. Inspected My Doubts and returned via navigation. | PASS. Only my doubts selected, zero matching records, zero for every visible status and matching empty state. Bell showed zero unread. | U01 and D09, Chrome accessibility labels | — |
| P09-002 / P09-003 | Student | Opened Raise a doubt and selected First Batch, Introduction, Data Types and Variables | Java Full Stack course and batch choices present. Lecture option available. Submit disabled before choosing scope. Default private. Submission pending. | D10 | — |

## Records, coverage and next steps

No Development test records created. Student, Faculty and Admin workflows, privacy, responsiveness and accessibility remain unverified. Confirm test-only scope before creating records. Keep mail disabled and use only approved recipients. No retention changes. See [defect register](phase-09-10-bug-report.md) and [smoke review](phase-09-10-regression-report.md).
