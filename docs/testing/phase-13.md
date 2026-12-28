# Phase 13 manual workbook

Development only. Use http://localhost:5173/login in separate profiles. Enter credentials privately. Use approved disposable fixtures, no production data. Obtain explicit permission for any transaction, external delivery, public endpoint, bulk email, destructive or irreversible action. Never edit payment evidence to simulate results. If a prerequisite is missing mark BLOCKED. Use [results](manual-test-results.md) for one row per execution including time, role, sanitized evidence, expected, actual, issue and status. Retain original worksheet steps through the [master index](master-test-inventory.md).

|ID|Check|Procedure and expected result|
|---|---|---|
|P13-001|Application startup|Start npm.cmd run dev once and load /login. Both listeners and UI must start without a fatal error|
|P13-002|Backend liveness|Open /api/v1/health/live. Expect HTTP 200 and live|
|P13-003|Database readiness|Open /api/v1/health/ready. Expect ready and connected|
|P13-004|Git secret protection|Inspect tracked paths and staged diff privately. Exclude all secrets, exports and uploads|
|P13-005|Authentication access restrictions|Sign out, revisit a dashboard and its API. Expect login and denied data|
|P13-006|Deactivated account access prevention|Deactivate a disposable verified Student and reload its existing session. Expect denial. Restore by Admin|
|P13-007|Session revocation|Reset a test password in another profile. Previous session must fail|
|P13-008|Cross-role endpoint restriction|Open Admin Payments with Faculty and Student accounts. Expect denial including direct API access|
|P13-009|Cross-course resource restriction|Use an authorized second-course fixture. Unrelated course file must be denied|
|P13-010|Cross-batch resource restriction|Compare same-course different-batch notices and lesson links. Restricted entries must be absent|
|P13-011|Faculty ownership validation|Second Faculty opens a different owner's draft. Edit and file access must fail|
|P13-012|Student record isolation|Second Student opens first Student's test receipt URL. Expect no content|
|P13-013|Invalid webhook signature rejection|Use a benign invalid signature on a configured Development callback. Expect rejection without event or enrollment|
|P13-014|Valid Test Mode webhook processing|With approval deliver Test capture. Confirm event, one capture, one enrollment and documents|
|P13-015|Duplicate webhook prevention|Redeliver same event. Compare counts, unchanged|
|P13-016|Out-of-order webhook handling|Deliver stale failed event after capture. No downgrade or duplicate enrollment|
|P13-017|Payment amount validation|Review approved mismatched amount fixture. Verify exception without entitlement|
|P13-018|Payment currency validation|Repeat with currency mismatch. No capture recorded locally|
|P13-019|Automatic reservation expiry|Confirm no expiry when unset. After approval let an abandoned test hold mature and restart. Release once only after provider confirms no pending or paid attempt|
|P13-020|Paid reservation preservation|Compare paid order before and after due time. Seat and enrollment unchanged|
|P13-021|Delayed payment reconciliation|Confirm a late capture with a full original batch. Keep financial record and review state without overbooking|
|P13-022|Concurrent seat reservation|Two eligible Students request last seat together. Only one hold|
|P13-023|Overbooking prevention|Admin tries allocating to full batch. Transaction must preserve original seat|
|P13-024|Coupon creation|Create valid fixed INR coupon in Payments. Reject duplicate on same course and discount leaving less than ₹1|
|P13-025|Coupon expiry|Check before start and after expiry. Reject both quotes|
|P13-026|Coupon usage limits|Race two Students on limit one. One claim, no second reservation|
|P13-027|Unauthorized coupon rejection|Student cannot edit coupon. Other course rejects unassociated code|
|P13-028|Historical price preservation|Compare receipt before and after coupon edit. All original amounts unchanged|
|P13-029|Payment reconciliation history|Reconcile approved order twice. Show reviewer, time, previous state and outcome without duplicate capture|
|P13-030|Test Mode revenue exclusion|Compare Test payment to production revenue. Production amount unaffected|
|P13-031|Unknown payment mode handling|Historical capture without evidence remains UNKNOWN on refresh|
|P13-032|Malware scanning verification|Upload benign tiny PDF. Check scan success before authorized preview|
|P13-033|Scanner failure access prevention|On isolated scanner-unavailable Development fixture repeat. Expect failure, no published file and prior version intact|
|P13-034|Unauthorized file URL prevention|Sign out and reopen protected URL. No file bytes|
|P13-035|PDF rendering verification|Open permitted library PDF, change page, bookmark and reopen. Saved page visible|
|P13-036|Video playback and seeking|Play authorized MP4, seek and resume. Verify partial response and resumed position|
|P13-037|Learning progress integrity|Replay same segment. Distinct watched duration must not double|
|P13-038|Duplicate assignment submission prevention|Submit the same assignment version twice. One submission|
|P13-039|Examination timer integrity|Refresh during timed attempt. Remaining time follows server deadline|
|P13-040|Examination timeout recovery|Reopen after timeout and worker restart. One final submission|
|P13-041|Assessment scoring integrity|Compare known correct, incorrect and manual answers with released grade|
|P13-042|Private message isolation|Use unrelated Student and Admin on private conversation. No unauthorized content|
|P13-043|Notification deduplication|Refresh and restart after one notification event. One recipient row|
|P13-044|Email preference enforcement|Disable optional email before due time. Confirm no optional delivery and security mail still works separately|
|P13-045|Approved reminder scheduling|Compare four future activity types against approved offsets. Change deadline then cancel. Suppress stale jobs|
|P13-046|Reminder recovery after restart|Restart across a scheduled trigger. Deliver eligible pending reminder once before deadline|
|P13-047|Support internal note privacy|Add internal Admin ticket note. Student must see only public responses|
|P13-048|Completion eligibility accuracy|Compare completion threshold with released grades and eligible playback. Incomplete case must remain pending|
|P13-049|Duplicate certificate issuance prevention|Refresh eligible enrollment twice. One valid certificate|
|P13-050|Certificate QR verification|Scan Development QR privately. Only minimal verification fields are visible|
|P13-051|Certificate revocation verification|With approval revoke a disposable Development certificate and rescan. Invalidated and no public PDF|
|P13-052|Dashboard count accuracy|Compare Admin, Faculty and Student dashboard counts to scoped source lists|
|P13-053|CSV export authorization|Export permitted rows then check unauthorized account has no access|
|P13-054|CSV formula injection prevention|Use harmless test title beginning with =1+1. Inspect raw CSV as text for protective apostrophe and quoting|
|P13-055|Large report pagination|Use approved large fixture. Compare successive pages for gaps and confirm export cap|
|P13-056|Mobile site responsiveness|At 360 px and full width tab through menus, dialogs, ledger and report tables. No inaccessible action|
|P13-057|Complete workflow regression|Complete J01–J11 and compare resulting records across roles|
|P13-058|Database integrity verification|Repeat aggregate checks from database report. Investigate any nonzero groups|
|P13-059|Production build verification|Run npm.cmd run build. Require zero exit and inspect warnings|
|P13-060|Production readiness review|Review all deployment items. Block approval while critical risks remain|
|P13-061|Webhook disabled|Decline webhook secret setup. Confirm disabled endpoint cannot mutate state|
|P13-062|Material statistics|Open material preview, authorized download and denied URL. Only successful responses count in reports|
|P13-063|Runtime permissions|On isolated database inspect runtime grants. Require no DDL or TRUNCATE before production|
|P13-064|Recovered order|Retry a recovered unbound Test order with approval. Provider reference must return and no second order should be created|
|P13-065|Revocation during reconciliation|Using an approved existing Development order, pause the API in a debugger after provider retrieval and before the write. Revoke the initiating session in a second profile, then resume. Expect denial and no financial mutation from that request. An audit entry is allowed. Repeat for Student verification with an approved Test payment only. Confirm an independently signed callback can still settle once.|

## End-to-end journeys

Use the same approved course and seat for continuity. After each arrow confirm persistence on reload, correct recipient and role scope. Record each result separately. Stop when a permission or prerequisite is absent.

### J01 · STUDENT REGISTRATION

Student registration → Email verification → Login → Profile management → Password recovery → Logout

### J02 · ADMIN ACADEMIC SETUP

Admin login → Category creation → Course creation → Subject/module/topic creation → Completion criteria → Course publication → Faculty account creation → Faculty assignment → Batch creation

### J03 · PAYMENT AND ENROLLMENT

Student selects published course → Checkout → Optional permitted coupon → Seat reservation → Razorpay Test Mode payment → Backend verification → Automatic enrollment → Payment receipt → Invoice → Admin batch allocation → Student My Courses

Include failed, cancelled and interrupted payment cases.

Do not initiate payment transactions without user approval.

### J04 · RECORDED LEARNING

Faculty creates lecture → Video upload → Malware scanning → Publication → Student playback → Resume watching → Learning progress → Lecture completion

### J05 · DIGITAL LIBRARY

Faculty contributes authorized book → Admin approval → Publication → Student library → PDF reading → Bookmark → Continue Reading → Permitted download

### J06 · ASSIGNMENTS

Faculty publishes assignment → Student submits work → Faculty evaluates → Result release → Student views marks → Authorized resubmission → Historical versions preserved

### J07 · EXAMINATIONS

Faculty creates question bank → Publishes assessment → Student starts attempt → Server timer → Autosave → Submission or timeout → Automatic scoring → Manual evaluation → Result publication → Student results

### J08 · COMMUNICATION

Student raises doubt → Faculty responds → Notification → Private messaging → Read acknowledgement → Doubt resolution

### J09 · ANNOUNCEMENTS AND SUPPORT

Admin publishes announcement → Eligible Student receives notification → Student raises support ticket → Admin responds → Student receives update → Ticket resolution

### J10 · CERTIFICATES

Student satisfies configured completion requirements → Backend eligibility validation → Automatic certificate generation → PDF download → QR verification → Authorized correction or revocation testing

Use Development test certificates only.

### J11 · DASHBOARDS AND REPORTS

Create and observe approved test activity → Admin analytics → Faculty analytics → Student analytics → Date filters → CSV exports → Compare reported metrics with authoritative records

For J03 close checkout before payment, inspect the hold and reconcile. Repeat with a provider-confirmed failure. Interrupt return after an approved capture and use Payment History to recover. Compare totals, documents, one enrollment and reserved versus allocated seats before and after allocation. For J11 compare counts and amounts under identical UTC dates, role, course and filters. Keep private exports out of Git.
