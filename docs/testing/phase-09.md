# Phase 09 manual acceptance

Run `npm.cmd run dev` from the workspace root in PowerShell. Use Development only. Open http://localhost:5173/login in separate browser profiles for an existing active Admin, assigned Faculty and verified paid Student. Use one active course with a subject, module, topic and published lecture. Have a same-batch peer, a different batch, an unrelated instructor and expired enrollment fixtures available. Use fictitious data and small harmless files. Never include passwords, bank data or keys in evidence.

Start at [My Doubts](http://localhost:5173/student/doubts), then [Student Doubts](http://localhost:5173/faculty/doubts) and [Admin monitoring](http://localhost:5173/admin/doubts). Use [Student Messages](http://localhost:5173/student/chat) and [Faculty Messages](http://localhost:5173/faculty/chat) in foreground tabs. Allow 15 seconds for a conversation, 30 seconds for the list and sidebar. In [Admin reports](http://localhost:5173/admin/communication-reports) select Reports for flagged posts. A report grants no chat access.

For a negative check, first open the record as an authorized user and copy only its local URL. Use the comparison user's own session and role prefix. Confirm no body or download, including after refresh. Run throttling only in a disposable environment, separately from other cases. Do not disable antivirus.

For the 24 December 2026 run see the [execution log](phase-09-10-manual-test-results.md). Only confirmed observations qualify for PASS or FAIL. BLOCKED records a dependency, and NOT TESTED means no completed check. Use the baseline steps only where allowed by the session. No high-volume checks, configuration changes, restarts, payment activity, real emails or destructive actions without the applicable authorization.

| ID | Feature | Preconditions | Manual steps | Expected result | Actual result | Pass/fail |
|---|---|---|---|---|---|---|
| P09-001 | Student doubt dashboard | Enrolled Student | 1. Open My Doubts. 2. apply Only my doubts, compare cards with records. | Counts use current scope and filters, including empty states | Only my doubts selected. All counts zero and matching empty state. U01, D09. | PASS |
| P09-002 | Raise course-specific doubt | Enrolled Student | 1. Choose Raise a doubt, pick an enrolled course and subject. 2. enter title and body, submit. | A private thread opens under that subject | — | NOT TESTED |
| P09-003 | Subject and topic mapping | Enrolled Student | 1. Choose a module, topic and published recording. 2. change module and reselect, submit. | Dependent fields reset and header shows the final path | — | NOT TESTED |
| P09-004 | Upload doubt attachment | Enrolled Student | 1. Attach a permitted PDF, confirm rights, upload. 2. wait for scan, submit and download. | Only the claimed file appears and its bytes match | — | NOT TESTED |
| P09-005 | Reject unsupported attachment | Enrolled Student | 1. Try an executable, an oversized document and a text file renamed PDF. | Unsupported or mismatched content is rejected | — | NOT TESTED |
| P09-006 | Student doubt submission confirmation | Enrolled Student | 1. Submit once. 2. read confirmation and reload the list. | Confirmation appears and exactly one thread persists | — | NOT TESTED |
| P09-007 | Faculty receives new doubt | Assigned Faculty | 1. Open Student Doubts. 2. filter Unanswered and inspect the new item. | Assigned subject and question are visible | — | NOT TESTED |
| P09-008 | Faculty posts response | Assigned Faculty | 1. Open that question. 2. include a scanned PNG and send a clarification. | Reply and file appear with Faculty identity and ANSWERED | — | NOT TESTED |
| P09-009 | Student receives response | Enrolled Student | 1. Refresh My Doubts. 2. open the thread and preview the PNG. | Authorized response and timestamp match | — | NOT TESTED |
| P09-010 | Follow-up discussion | Enrolled Student | 1. Send a follow-up and refresh the Faculty list. | State becomes AWAITING_RESPONSE and prior messages remain | — | NOT TESTED |
| P09-011 | Resolve doubt | Enrolled Student | 1. Set RESOLVED then try replying. | Composer is absent and backend rejects ordinary replies | — | NOT TESTED |
| P09-012 | Reopen doubt | Enrolled Student | 1. Set REOPENED and have Faculty respond. | Thread returns to answered with new reply | — | NOT TESTED |
| P09-013 | Preserve discussion history | Enrolled Student | 1. Review status history and scroll through the replies after reload. | Actors, order and previous resolution remain | — | NOT TESTED |
| P09-014 | Course-wise discussion visibility | Enrolled Student | 1. Share a new question course-wide. 2. compare with peer and outsider accounts. | Only eligible course peers and authorized staff see it | — | NOT TESTED |
| P09-015 | Batch-wise discussion visibility | Enrolled Student | 1. Select the allocated batch and share with that batch. 2. compare same and different batch accounts. | Only allocated peers in that batch see it | — | NOT TESTED |
| P09-016 | Unauthorized Faculty doubt access | Unrelated or expired fixture | 1. Open a copied private doubt URL under an unrelated Faculty account. | No thread or attachment access | — | NOT TESTED |
| P09-017 | Unenrolled Student doubt restriction | Unrelated or expired fixture | 1. Open My Doubts without an enrollment and attempt to select the protected course. | Course missing and direct access refused | — | NOT TESTED |
| P09-018 | Create private conversation | Enrolled Student | 1. Start Messages twice for the same Faculty and academic scope. | Same conversation opens both times | — | NOT TESTED |
| P09-019 | Student sends private message | Enrolled Student | 1. Send a distinctive harmless line. 2. inspect timestamp and sender. | Exactly one persistent post with authenticated sender | — | NOT TESTED |
| P09-020 | Faculty receives message | Assigned Faculty | 1. Keep Messages visible through a polling interval. 2. open the new conversation. | Preview and conversation show the same text | — | NOT TESTED |
| P09-021 | Faculty replies | Assigned Faculty | 1. Send a reply. 2. check the Student window. | Reply appears after refresh or foreground polling | — | NOT TESTED |
| P09-022 | Message history after refresh | Enrolled Student | 1. Reload the chat and page backwards through more than 30 posts if available. | History remains chronological without page overlap | — | NOT TESTED |
| P09-023 | Unread message count | Enrolled Student | 1. Leave the thread, receive two messages. 2. reload sidebar and chat list. | Unread counts increase by two independently of bell read state | — | NOT TESTED |
| P09-024 | Message read status | Enrolled Student | 1. Open latest messages in a visible tab. 2. refresh both accounts. | Unread count clears and sender sees Read only after acknowledgement | — | NOT TESTED |
| P09-025 | Message attachment access | Assigned Faculty | 1. Upload and send a DOCX then download as participant and as outsider. | Only the participants can download | — | NOT TESTED |
| P09-026 | Unauthorized conversation access | Unrelated or expired fixture | 1. Paste another conversation ID into a Faculty chat URL. | Access refused even for another teacher of the course | — | NOT TESTED |
| P09-027 | Other Student message access prevention | Unrelated or expired fixture | 1. Use a second enrolled Student session with the original chat URL. | No peer can read the conversation | — | NOT TESTED |
| P09-028 | Duplicate message prevention | Enrolled Student | 1. Using developer tools manually resend the same reply with the original request_id and valid CSRF token. | One post, one logical alert | — | NOT TESTED |
| P09-029 | Connection failure and recovery | Enrolled Student | 1. Go offline before sending, reconnect. 2. retry without editing, refresh. | Error is visible and the recovered post appears once | — | NOT TESTED |
| P09-030 | Message spam rate limiting | Enrolled Student | 1. In an isolated session repeat valid sends up to the documented limit. 2. wait for reset. | Excess writes return 429 and normal operation resumes | Traffic restriction. No high-volume sends in this session. | BLOCKED |
| P09-031 | Unsafe message content prevention | Enrolled Student | 1. Send literal angle brackets, quotes and an HTML tag as plain text. | Text does not execute or change the page structure | — | NOT TESTED |
| P09-032 | Expired enrollment restrictions | Unrelated or expired fixture | 1. Use an expired enrollment fixture to revisit the thread, contact selector and saved file URL. | Protected content and contacts are unavailable | — | NOT TESTED |
| P09-033 | Faculty allocation change restrictions | Unrelated or expired fixture | 1. Use a fixture with an ended assignment and no overlapping assignment. 2. revisit the old chat. | Neither participant can access the private history | — | NOT TESTED |
| P09-034 | Admin doubt monitoring | Active Admin | 1. Filter Doubt Management by each scope and teacher then open a matching discussion. | Results respect filters and show status events | — | NOT TESTED |
| P09-035 | Doubt statistics and reports | Active Admin | 1. Compare course, subject, batch and Faculty report counts with known replies and times. | Group totals and first reply minute averages agree | — | NOT TESTED |
| P09-036 | Private message privacy restrictions | Active Admin | 1. Check report rows and attempt to open a copied chat and file URL. | Only aggregate or reported metadata is available | — | NOT TESTED |
| P09-037 | Report inappropriate content | Assigned Faculty | 1. Report a Student post. 2. acknowledge in Admin Reports, hide a reported academic post. | Reason persists, hidden body and attachment are withheld, chat remains private | — | NOT TESTED |
| P09-038 | Mobile messaging responsiveness | Enrolled Student | 1. Resize to phone width. 2. navigate by keyboard, type a long line, send and open menus. | Controls remain reachable and text wraps | — | NOT TESTED |
| P09-039 | Mandatory attachment scanning | Enrolled Student | 1. Upload a benign document with Defender ready and repeat in a controlled environment where scanning is unavailable. | Only a successful scan produces an attachable file | — | NOT TESTED |
| P09-040 | Existing functionality preservation | Active Admin | 1. Visit existing dashboards, courses, library, assignments and assessments using previous guides. | Existing routes and role guards still work | — | NOT TESTED |
| P09-041 | Additional case — private default | Enrolled Student | 1. Open a new doubt without changing visibility and check a course peer. | Peer sees no discussion | — | NOT TESTED |
| P09-042 | Additional case — reservation only | Enrolled Student | 1. Open scope selector with a reserved seat but no allocation. | Batch path is unavailable | — | NOT TESTED |
