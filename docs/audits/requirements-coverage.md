# Provisional implementation inventory

BLOCKED for formal coverage. No original approved FRD v1.0, PRD or traceability matrix found in project or identified supplied attachments. Please supply originals, including the 409 requirements and 34 business rules, to reconcile each actual ID and exclusions. No inferred requirement codes or coverage percentage. Evidence comes from architecture.md and phase reports. A, F and S mean Admin, Faculty and Student respectively. Source paths are relative to frontend/src/features and backend/src/modules except the app and routes entries.

|Phase|Capability|Roles|UI|Server|PostgreSQL evidence|P13 checks|Status|
|---|---|---|---|---|---|---|---|
|00|Foundation|All|app|routes/index|auth_migrations|001–004|IMPLEMENTED|
|01|Public website|Public|public|courses/read|courses|056|PARTIALLY IMPLEMENTED · enquiry and legal approval|
|02|Identity|All|auth, profile|auth, users|users, sessions, tokens|005–008|IMPLEMENTED|
|03|Academics|A F|admin, faculty|courses|courses, subjects, batches|009–011|IMPLEMENTED|
|04|Payment and seats|A S|payments, admin/StudentSeats|payments|checkout_orders, payments, enrollments|013–031|PARTIALLY IMPLEMENTED · delivery and expiry disabled|
|05|Recorded learning|F S|learning|learning|learning_items, lecture_progress, material_access|032–037|IMPLEMENTED|
|06|Library|All|library|library|library_books, library_progress|034–035|IMPLEMENTED|
|07|Assignments|All|assignments|assignments|assignment_work, assignment_evaluations|038|IMPLEMENTED|
|08|Exams|All|exams|exams|assessments, exam_attempts|039–041|IMPLEMENTED|
|09|Doubts and chat|F S|communication|communication/threads|threads, posts|042|IMPLEMENTED|
|10|Support and notices|All|communication|communication/worker|tickets, notices, notice_jobs|043–047|IMPLEMENTED|
|11|Completion|All, Public|completion|completion|course_awards, certificates|048–051|IMPLEMENTED|
|12|Reports|All|analytics|analytics|role-scoped SQL, reconciliation_log|052–055|IMPLEMENTED|

For every row manual acceptance remains pending. Execute the [original worksheets](../testing/master-test-inventory.md) and [journeys](../testing/phase-13.md). Only the P09-001 historical observation is established. Confirm provisional publication, INR Test Mode, assignment scope, 90% distinct playback, latest released grade and immediate Development certificate rules before release. Consult [open issues](../bugs/bug-register.md).
