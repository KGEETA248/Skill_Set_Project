# Development assessment migration

Verified both environment targets against the non-default, non-primary Skill_Set Development endpoint without printing connection values. The guarded direct migration runner checked 43 existing tables and seven prior names. Only 1803000000000_assessments.js was applied. History advanced to eight, inventory to 48. Pooled SELECT, INSERT and UPDATE privileges confirmed on all five additions. No prior data reset, seed or production change. Do not migrate on startup.

| Table | Purpose |
|---|---|
| exam_questions | Owned bank item, academic FKs, version, prompt, option array, scoring key, model, explanation and archive state. Revisions recorded in events. |
| assessments | Composite course/subject and course/batch references, optional module/topic, revision, status, schedule and validated configuration. Paper JSON stores selected question IDs, revisions, full text, choices, marks and keys. |
| exam_attempts | Enrollment FK supplies identity and course. Unique exam/enrollment/number and partial uniqueness for one open run. Immutable randomized paper, start, deadline, answer and review map, optimistic revision, submission, timeout, evaluation and released result. Indexed open deadlines. |
| exam_grants | Extra allowance per assessment and enrollment. Each authorization adds one, with audit event. |
| exam_events | Question, publication, schedule, start, submission, timeout, grading, retake and release history with actor and timestamps. Correction records preserve earlier grades, reason and result versions. |

Questions, answers and scoring details are grouped as JSONB within the transaction boundary, with strict application validation. SQL constraints cover identities, schedules, state and uniqueness. No assessment file uploads. Existing academic, enrollment, payment, assignment, learning and library structures remain intact.

Draft saves copy the chosen bank revisions. Publication locks that paper. To reschedule before any attempt, return to Draft, edit and publish again. Closed papers cannot reopen. Once attempts exist content and rules stay frozen. Archived titles leave Student views, so release and allow result review before archival. No destructive down migration. Released attempts remain individually available for later approved course processing. No highest, latest or average result aggregation has been selected for course completion.
