# Notification operations

The Development API starts a PostgreSQL worker after listening. First pass after three seconds, subsequent passes about fifteen seconds after completion. Each pass checks due announcements and reminders, processes up to 30 event jobs and attempts one optional email. No browser timer is required. pg row locks with SKIP LOCKED protect workers. New events are inserted transactionally. Workers see committed data only. Installation created no historical jobs.

| Source | Recipient and link | Optional email |
|---|---|---|
| Faculty creation, verification, password or account status change | Creating Admin directory or active account profile | Existing verification and reset path only |
| Verified Test Mode payment, enrollment, batch allocation or change | Order holder, Payments or My Courses | Original payment_mail confirmation only for payments. Enrollment and batch opt in separately |
| Lecture or material publication and published revision | Currently eligible enrollment, course learning | Learning preference |
| Book published | Eligible mapped readers with active category and current PDF, Library | Library preference |
| Assignment publication and deadlines | Current course or batch, assignment after availability. Skip ordinary reminders once submitted | Assignment preference |
| Submission or revised submission | Currently assigned author, assignment | In app |
| Released evaluation, revision request or revised deadline | Specific eligible Student, assignment | Assignment preference |
| Published paper or upcoming opening | Eligible Students, assessment | Examination preference |
| Submitted or timed out, evaluation completed | Assigned author, assessment | In app |
| Released result or extra attempt | Eligible individual Student | Results opt in, extra attempts in app |
| Doubt creation, response, follow-up or state change | Eligible owner and assigned Faculty except acting user, thread | Faculty responses opt in |
| Chat | Other eligible participant, conversation | Generic opt-in message only |
| Published announcement | Current targeted audience, announcement | HIGH and URGENT only, opt in |
| Ticket opened, assigned, updated, replied to or transitioned | Requester and assigned Admin, or active Admin queue when unassigned, excluding actor | Support preference. Internal notes excluded |

Default in-app alerts on. Optional email off. Account, payment, enrollment and batch in-app updates remain mandatory. Separate account and payment mail does not depend on these preferences. Faculty creation uses existing verification and temporary-password procedures. No plaintext credential mail was added. SYSTEM is reserved. Fixed event labels provide the notification copy and internal links come from server-owned templates.

## Reminder settings

No approved lead times were supplied. These optional backend process variables accept integer minutes from 1 through 10080. Leave absent to disable. Do not set empty values. Restart the Development process after configuration changes.

- ASSIGNMENT_REMINDER_MINUTES covers normal and revised deadlines.
- EXAM_REMINDER_MINUTES covers assessment opening.
- ACCESS_REMINDER_MINUTES covers enrollment expiry.

A new committed publication, revision request or enrollment seeds the relevant schedule. Dedupe uses event, resource, optional work and deadline. The worker rechecks availability, deadline, scope and applicable submission state before fan-out and checks eligibility again before sending optional mail. Restart recovers due unprocessed jobs. Unpublished, expired or out-of-scope work cannot grant access. Set lead times before creating fixtures. Existing scheduled due times do not automatically move when an operator changes lead settings. Scheduled announcements use the author's explicit time without a reminder setting. Expiry is derived. A schedule that expires while offline remains unavailable.

## Recovery

Use Admin → Communication Reports → Jobs, Delivery and Failures. Unique recipient and event keys prevent repeat fan-out. Production-scale delivery needs a supervised worker, bounded scans, monitoring, mail throughput review and an approved retention plan. Processing errors retry with increasing minute delays up to six attempts. A failed operation rolls back its fan-out before recording a safe diagnostic. Existing payment and security mail keep their own behavior.

Optional mail reuses Nodemailer with Gmail TLS and existing secrets. Fixed subject, escaped HTML, text alternative, server URL and stable Message-ID. Known temporary failures retry up to five attempts with 1, 2, 4 and 8 minute delays. Permanent failures stop. Interrupted claims after five minutes and unclear SMTP acknowledgements become UNKNOWN for provider review. SMTP does not guarantee exactly-once delivery. SENT means accepted by the transporter, not proof of inbox receipt. Review failures before considering any intervention. Do not replay historical queues or send mass mail.
