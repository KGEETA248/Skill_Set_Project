# Skill Set metric definitions

## Conventions

A means Admin across Development. F means Faculty with current assignment, relevant batch and subject, with authored tasks for grading. S means the signed-in Student only. Staff means A and F. All includes the three roles within these limits. No Production activity is queried. Current means evaluated when the query runs, with no historical snapshot. A cohort selects rows by the specified event, then displays their current state. An activity with no applicable event timestamp appears only under All. UTC presets include today to the next midnight. Previous month ends at the current month's start. Custom dates include both dates and span at most 366 days. Daily charts show the latest 60 observed dates and do not interpolate gaps.

Unless specified otherwise, counts are exact row counts after role and report filters. A count has no denominator. Counts can be zero. Missing observations, unsupported measurements, means with no graded rows and rates with zero denominator are unavailable. Rates are 100 times numerator divided by denominator. PostgreSQL rounds to two decimal places. All grades below are released only. Pending results are never zero marks. Dates in time columns are shown in UTC and exported as timestamps.

## People, enrollment and resources

| Metric | Scope and source | Unit and rules | Time |
|---|---|---|---|
| Registered, verified and active Students | A users | Student accounts including inactive and pending. Verified requires verified_at. Active requires ACTIVE. | Registration created_at, dashboard current |
| Faculty, active Faculty | A users | All Faculty accounts and ACTIVE subset | Current |
| Courses, published, draft, subjects, batches | A courses, subjects, batches | One row per item including history, status subsets use exact stored values | Current |
| Enrollments, active, expired, unique Students | All checkout_orders, payments, enrollments | One paid entitlement. Active when valid_until is in the future. Unique counts distinct users. A refund alone does not end access. No explicit revocation ledger | confirmed_at cohort |
| Eligible Students | All comm_members | Distinct active users with valid enrollment and non-archived course, subject to teaching scope | Current |
| Pending allocation | All student_batch_changes | Paid order without any allocation change. Current checkout batch is the reservation until first assignment | Confirmation cohort |
| Batch status, starts, ends and capacity | A batches | One batch. Upcoming, active and completed use recorded status | Current |
| Allocation, reservation, availability | A checkout_orders and student_batch_changes | Count once by current seat. Allocated has a change, reserved has none, paid pending is unallocated with enrollment. Available equals capacity minus all orders. Expiry does not free seats | Current |
| Occupancy and utilization | A batches | Allocated / capacity and total occupied plus reserved / capacity respectively. Batch completion divides earned allocated enrollments by allocated seats | Current |
| Popularity and engagement | A courses | Compare actual paid enrollments and distinct eligible learners with a progress record on a current published lecture. Zero published lectures flags missing content. No subjective rank or risk score | Current |
| Course contribution | A courses, faculty_assignments, learning_items, assignments, assessments | Current assigned names, published content, task inventories including drafts and archives, current eligible pending assignment grades and average applicable released paper marks | Current |
| Faculty assignments and contributions | Staff faculty_assignments, learning_items, library_books, assignments, assignment_evaluations, exam_events, threads | Admin counts distinct explicit links, authored items, distinct evaluated work versions, distinct manually evaluated attempts, first replies, unresolved assigned questions and completed linked enrollments. F dashboard expands broad assignments to matching subjects and batches | Current |
| Learning | All lecture_progress, current learning_files | One eligible learner and published lecture. Completion requires completed_at. Viewed percent uses distinct seconds / duration. Completion rate uses completed pairs / eligible pairs. Never-started excluded by date filters | last_seen |
| Content | Staff learning_items | One item. Current-file recorded viewers per lecture, not repeat plays. Material access counters unavailable | created_at cohort |
| Books and library activity | A library_books, library_categories, library_events. F owns authorized contributions | One book, current course mappings, lifetime view and download events separately. Unique Student readers count distinct Student actors on view only. Activity report filters events. A view does not prove reading | Book creation or event created_at |
| Saved and recent reading | S library_saved, library_progress | Current permitted books with active save or visible current-file progress. Last page and last read are separate from mastery | last_read |

## Academic results

Recipient rows join published or closed work to currently eligible paid course and allocated batch members with available curriculum. The assignments report also requires availability. One Student taking three papers contributes three pairs and one unique Student. Cohort reports do not reconstruct past eligibility. Group reports use the current full set, independent of date-filtered detail. Historical certificates are never inferred from current grades.

| Metric | Scope and source | Unit and numerator / denominator | Time |
|---|---|---|---|
| Submission, missing, late and revision | All assignments, assignment_work, assignment_requests | Latest submitted version per eligible learner-task pair. Submitted / eligible pairs. Missing means no submission after due date or closure. Late is the immutable submission flag. Revised means version above one. A requested revision is distinct | available_at |
| Evaluation and average marks | All assignment_evaluations | Latest evaluation on applicable version. Outstanding revision or unreleased mark excluded from grade. Average is sum of marks / applicable released rows. Individual percent is marks / maximum | Assignment availability |
| Quiz and exam inventory | A assessments | Count by configured kind across all states. Faculty upcoming uses authored published papers with future opening | Current |
| Attempts | All exam_attempts | One start, submitted timestamp and timeout per stored attempt. History includes prior tries. No recorded start after close is an observation about today's eligible roster, not historical absence proof | started |
| Participation and distribution | All assessments and exam_attempts | Pairs with any start / eligible paper pairs. Total attempts and submitted attempts are separate counts. Latest submitted attempt governs outcomes, even when unreleased. No threshold excluded from pass and fail rates | opens |
| Pass, fail and grades | All released result JSON | Pass or fail pairs / pairs with Pass or Fail. Use outcome filter for the breakdown. Means divide released totals or individual percentages by released pair count. No cross-domain average | opens |
| Earned courses and completion rate | All course_awards | Distinct earned enrollment records / paid enrollments in scope. Incomplete here means not earned. Current eligibility and missing activities use Phase 11's live checklist, including grade and mandatory activity rules | Confirmation cohort, earned timestamp shown |
| Certificates | All certificates | Generation, failures, pending, valid, replaced and revoked count documents by status. Issued requires issue timestamp. Reissued requires a predecessor and issue timestamp. Unique awards count distinct enrollments with an issued document. Development only | created_at |

## Money

Only A and the owning S see orders. A additionally sees current per-course and per-Student verified collections. The schema enforces INR. Use exact bigint paise and PostgreSQL numeric division by 100 with two decimals, exported as decimal strings. No exchange rates. A new verified capture through the existing Test Mode gateway writes an order-specific audit event in the settlement transaction. Only that evidence qualifies a row as TEST. Missing evidence means UNKNOWN, including legacy captures. No inference from today's settings and no backfill. There is no supported production payment path. Production collections are INR 0.00. Never combine UNKNOWN with classified totals.

Each order is one transaction row. A payments row is evidence of verified capture. Gross is the captured order amount after discounts. Refunds use the latest cumulative refunded amount once. Net is gross minus that amount. Discount is fixed discount plus coupon saving and is not subtracted twice. Coupon use counts captured rows with a nonempty coupon. Unverified orders use order creation time with no collected value. Verified selection uses confirmed_at. Refunds are attributed to the selected capture cohort, not dated cash flows. An unverified order is not evidence of failure. Local reconciliation labels flag an unverified order, missing mode or refund for review. They do not assert provider reconciliation, profit or recognized revenue. Failed attempts and Production collections cannot be reconstructed from this ledger.

## Communication

- Doubts and support use threads created_at. A monitors all, F authorized doubts and own support, S own threads. Open is OPEN only. Unanswered includes OPEN, REOPENED and AWAITING_RESPONSE. Outstanding excludes RESOLVED and CLOSED. Average elapsed minutes uses first_reply or resolved_at minus created_at over rows with that timestamp. Support includes priority and category from tickets.
- A Messages counts private posts and distinct active conversations by UTC day sent. No participant or text. A Notifications counts notices by created_at, including delivery-only rows. App read uses seen, app unread excludes rows with seen. Archived rows are included here. Personal dashboard unread excludes archived. Attempts are send claims, retries are attempts beyond the first. SENT means SMTP acceptance only.
- A Announcements shows current status by publication or scheduled timestamp, recipient records and unique revision read marks. A Reminders counts scheduled jobs by due time and processing state. Processing does not prove delivery. Configuration indicators show whether each lead is configured.
- Dashboard messages use the existing read high-water mark. Personal recent alerts, deadlines, reading, learning, batch and result lists are small ordered selections from the corresponding sources. They are not totals.
