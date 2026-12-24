# Assignment data model and migration

Verified pooled and direct connection targets against Skill_Set Development, excluding primary and default branches. The guarded runner checked 37 preexisting application tables including migration history and the six prior migration names. Only 1802000000000_assignments.js was applied. Inventory reached 43 tables and seven migrations. All six new tables have pooled SELECT, INSERT and UPDATE privileges. No prior migration replay, resets, data seeds or Production changes. No migration required on startup.

| Table | Design |
|---|---|
| assignments | Owner Faculty, course/subject composite FK, optional module and topic checked against the hierarchy, optional course/batch composite FK, rules, dates, status and optimistic revision. One assignment has one audience. |
| assignment_work | Enrollment order FK supplies Student identity and course. Unique version per assignment and enrollment, partial uniqueness for one draft. submitted_at, deadline snapshot and late flag are written together. Highest finalized version is current. |
| assignment_files | Reference when work_id is null, otherwise tied to a version through a composite FK. UUID object key, uploader, safe name, MIME, bytes and retirement date. |
| assignment_evaluations | Append-only revisions per submitted work, evaluator, timestamps, marks, feedback and release. Composite FK pins maximum marks. Database check enforces zero through maximum. |
| assignment_requests | One authorized next attempt per final version. Reason, feedback, Faculty, request time and future due date. Consumed by the next finalized version. |
| assignment_events | Actor, timestamp, assignment and optional work reference, action and snapshots. The existing audit log also receives management, finalization and grading events. |

## Lifecycle and provisional choices for review

1. Faculty creates DRAFT. It can publish or archive. PUBLISHED can return to DRAFT, close or archive. CLOSED can reopen through publication or archive. ARCHIVED is terminal. Availability is enforced separately. Draft reference files and fields become locked once any Student draft or final exists, to protect even in-progress work. A later original deadline is an explicit logged exception. It does not change recorded late flags or revised deadlines.
2. A Student saves one private draft with next version number. Finalization requires nonempty permitted answer text or an attached verified file. Notes do not substitute. The database timestamps finalization and checks access expiry and deadline. Retrying the same work ID while authorized returns its original receipt. No final content is overwritten.
3. Latest final starts Awaiting evaluation. Saving a private grade represents review in progress. Release produces Evaluated. An authorized correction appends a new released evaluation and preserves prior scores and feedback. Only the latest final without an outstanding request can be graded. A Student receives released revisions only. No automatic penalty, rounding of stored marks, passing rule or certificate. Display percentages are rounded to two decimals.
4. If enabled, Faculty may issue an individual request on the latest final of a published assignment. This changes the derived state to Resubmission required. It authorizes one next version with a separate future deadline. No independent unlimited attempts or fixed lifetime cap. Initial late permission does not override the revised deadline. After a revised final the old request remains in history. No automatic extensions or exception workflow for expired revised requests.
5. Dates are timestamptz. UI input and display use browser local time. Account locks, the shared academic advisory transaction lock, revision checks and unique constraints serialize writes. Binary transfer and scanning occur outside locks with authorization repeated before registration. Shared serialization favors consistency over high-volume throughput.

Lifecycle events include created, edited, attachment_added, attachment_replaced, attachment_removed, published, unpublished, closed, archived, extended, submitted, resubmitted, grade_draft, released, corrected and revision_requested. These and dashboard indicators are available for future integration. No notification center or email dispatch. Do not expose private grade events in Student notifications.
