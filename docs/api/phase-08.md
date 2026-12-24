# Assessment contracts

Base /api/v1/{role}/assessments for admin, faculty or student. Same-origin authenticated session and X-CSRF-Token from /auth/csrf for JSON mutations. Standard data and error envelopes. Admin has GET only.

| Endpoint | Behavior |
|---|---|
| GET / | Scoped dashboard, assessment cards, attempt summaries, released results and report rows. Staff see activity. Faculty see their question bank and assigned paths. |
| GET /:id | Instructions, schedule and current state. Staff inspect paper and submitted answers. Student sees own history only. |
| POST /question | Faculty supplies target and body with type, difficulty, prompt, options, key, model, explanation and marks plus archived flag. Include id and revision to edit. |
| POST /paper | Faculty supplies target, opens and ends ISO timestamps, config and ordered paper of question id, revision and marks. Include id and revision to edit a draft. |
| POST /:id | Role-specific actions below. |

Target fields are course_id, subject_id, nullable batch_id, module_id and topic_id. Config includes Quiz or Exam kind, title, description, instructions, minutes, limit, pass or null for quiz, total and shuffle, mix, keys and extra booleans. Backend validates totals and the academic path. To author a new paper-specific question, add it to the bank first. Use one option per line with identical key text. Boolean keys are True or False.

Student actions on /:id

- start with number for requested next attempt. A duplicate open attempt returns its ID. resume with attempt id returns sanitized ordered questions, saved answers, revision, database time and deadline or the terminal receipt.
- save with id, revision and full answers map keyed by question UUID. Each value has review boolean and value as selected option strings or written text. Only a confirmed save advances the client revision. submit with id and revision finalizes the persisted answers. A repeated submission returns the existing receipt.
- No marks, scoring fields or ownership claims are accepted as authority. Result summaries and filtered CSV are generated from authorized dashboard responses.

Faculty actions on /:id

- status uses expected revision and Draft, Published, Closed or Archived. No closing while attempts remain active. grant uses enrollment and current extra count, only after configured attempts are exhausted when additional attempts are enabled.
- grade uses attempt id, revision, manual map of question IDs to marks and feedback, overall feedback, draft boolean and reason for corrections. Objective items are always recalculated. Written marks must be complete before completion.
- release uses attempt id and revision. bulk publishes eligible completed attempts without an earlier release. Release corrected marks individually. Publication is allowed only once the window ends or Faculty closes the paper. Explicit key disclosure also checks for other open papers using the same questions.

## Reporting definitions

Counts use authorized assessment IDs by kind and lifecycle state. Upcoming is published before opening, Available is within the window and Ended is after the window. Closed is explicit early or manual closure. Eligible counts distinct current Student IDs in scoped rosters. Attempts count each numbered run, including retakes. In progress means unsubmitted. Submitted includes timeouts. Pending evaluation means submitted with incomplete evaluation. Evaluated includes completed or released runs. Results, Pass and Fail count released attempts only. Absence counts eligible enrollment and paper pairs with no attempt when Closed or Ended. Average marks is the arithmetic mean of raw released scores per attempt, not course credit. No threshold is distinct from failure. Filters and ten-row paging operate on scoped browser data. CSV includes all matching rows, not only the current page. Never share reports outside the authorized audience.
