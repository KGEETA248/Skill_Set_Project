# Phase 09 · Student doubts and private messaging

Development implementation awaiting manual acceptance. [Combined checkpoint, verification and outstanding work](phase-09-10-combined-report.md).

Students choose an enrolled course and subject, optional hierarchy and permitted audience. Private academic threads are the default. Students must explicitly choose course or allocated batch sharing. The academic author and eligible peers may post follow-ups. Faculty work within current assignments. Admins search, filter, monitor, close and moderate academic discussions. No Admin chat reader is supplied.

## Lifecycle and metrics

New OPEN doubts become ANSWERED on a Faculty reply or AWAITING_RESPONSE on a Student follow-up. Faculty can mark answered after a prior response. The owner or Faculty can resolve. The owner or Admin can reopen a resolved discussion or close it. Faculty and Admin can close active discussions. CLOSED is final. Chat has no academic resolution actions. Moderation hides a post and its attachment while retaining the underlying record.

Counts are distinct thread rows in the current filtered scope. Unanswered includes OPEN, AWAITING_RESPONSE and REOPENED. The Student default is own doubts. Lists order by last public update. First response is the first Faculty reply measured from creation in elapsed minutes. Reports credit that responder once. Unanswered threads contribute no time. Course, subject, batch and responder groups are separate. Resolution activity includes closed cases in the grouped report. Time to resolution uses the current resolution timestamp and excludes never-resolved rows.

## Delivery

One Student and one assigned Faculty per course, subject and optional batch. The Student starts the conversation. Authenticated foreground polling refreshes current chat approximately every 15 seconds and conversation lists and badges every 30 seconds. This is near-real-time. Messages persist in PostgreSQL, with 30-post cursor pages. Acknowledging the visible latest page advances a durable high-water mark. Read indicates acknowledgement through that message, not evidence that a person studied the content. Retry the same draft after a connection problem. Reloading clears unsent text and selected files.

Changed implementation areas include the communication migration, policy, threads, report and route modules, existing access middleware, shared upload component, dashboard, router and communication UI. See [manual worksheet](../testing/phase-09.md), [API](../api/phase-09.md), [database](../database/phase-09.md) and [security](../security/phase-09.md).
