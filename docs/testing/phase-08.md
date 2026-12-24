# Phase 08 manual checks

All cases await user execution. Record observed results and pass/fail, or mark blocked if prerequisites are missing. Use disposable academic data, separate local browser profiles and existing Test Mode enrollments. Do not initiate payments or share cookies, answer keys or private reports.

1. Run `npm.cmd run dev` at the root. Open http://localhost:5173. Use /faculty/assessments, /student/assessments and /admin/assessments.
2. Prepare active Faculty scope and an eligible Student. Include unrelated accounts for denial checks. Use independent papers for timing, grading and retakes. For quick manual checks choose a short duration inside a longer availability window. Browser times display locally.
3. Create questions first, then select them in the paper editor. For edits reopen the draft from the dashboard. Wait for Saved before refreshing. Close a paper only after active attempts finish. Access checks should use fresh requests and the current profile's own session.

| ID | Feature | Preconditions | Steps | Expected | Actual | Pass/fail |
|---|---|---|---|---|---|---|
| P08-001 | Admin assessment dashboard. | Admin login | Open assessments and expand reports. Compare totals with individual papers and attempts. | Real counts, no grading controls. | | |
| P08-002 | Faculty academic scope. | Faculty login | Expand Teaching scope and compare with Admin assignments. | Only assigned subject and audience choices. | | |
| P08-003 | Create single-choice question. | Assigned subject | Choose New question, Single, enter three option lines and one matching key line. Save. | Bank shows question and key. | | |
| P08-004 | Create multiple-choice question. | Assigned subject | Choose Multiple and enter two distinct matching key lines. | Both correct answers retained. | | |
| P08-005 | Create True or False question. | Assigned subject | Choose Boolean. Enter True as key. | Only True and False options. | | |
| P08-006 | Create short-answer question. | Assigned subject | Choose Short and supply a model answer. | Saved without automatic key. | | |
| P08-007 | Create descriptive question. | Assigned subject | Choose Descriptive with explanation and model. | Written prompt saved. | | |
| P08-008 | Question validation. | Question editor | Try zero marks, duplicate options, unknown key and two Single keys separately. | Each rejected without a new valid row. | | |
| P08-009 | Question bank search and filters. | Several bank entries | Search prompt fragment. Filter scope and difficulty. Change page if over ten. | Only matching entries. | | |
| P08-010 | Question editing and archival. | Disposable question | Edit text. Save then archive. Check new paper selection. | Bank shows archive, selection excludes it. | | |
| P08-011 | Create quiz. | Bank with matching questions | Create Quiz with window, duration and explicit limit. Add questions and save. | Draft created. | | |
| P08-012 | Create scheduled examination. | Eligible batch | Create Exam for batch with future schedule, positive duration and passing marks. | Correct audience and window. | | |
| P08-013 | Select question bank questions. | Draft editor | Select two bank items. Reorder, adjust marks and remove one. | Order and marks follow remaining selections. | | |
| P08-014 | Calculate maximum marks. | Draft paper | Allocate 2 and 3 marks. Inspect total before and after saving. | Total equals 5. | | |
| P08-015 | Validate passing marks. | Five-mark exam | Try negative and 6 passing marks. Then save with 3. | Invalid thresholds rejected. | | |
| P08-016 | Validate examination schedule. | Draft | Try end before start or a window shorter than duration. | Invalid schedule rejected. | | |
| P08-017 | Preview question paper. | Draft saved | Open title and expand preview. Compare prompts, keys and marks. | Staff can inspect paper before publication. | | |
| P08-018 | Save assessment as draft. | Draft saved | Refresh Faculty page and check Student list. | Draft retained, hidden from Student. | | |
| P08-019 | Publish assessment. | Valid draft | Set Published and confirm. Review timestamps. | Scheduled or available according to server time. | | |
| P08-020 | Batch-specific examination access. | Matching and nonmatching Students | Compare both lists with the batch allocation record. | Assigned member only, reservation insufficient. | | |
| P08-021 | Unauthorized Faculty access prevention. | Another Faculty | Open copied details from different Faculty profile. | Other owner denied. | | |
| P08-022 | Student assessment listing. | Active enrollment | Check list and use search, scope filters and sort. | Accessible quizzes and exams only. | | |
| P08-023 | Examination instructions. | Published paper | Open title without confirming Start. Inspect counts, types and policies. | No timer or attempt created. | | |
| P08-024 | Prevent early examination access. | Upcoming exam | Open instructions before start and try starting. | No usable start or questions. | | |
| P08-025 | Start eligible examination. | Available paper | Confirm timed start. Record remaining time. | One new attempt with server deadline. | | |
| P08-026 | Countdown timer. | Started attempt | Observe timer, compare with closing time and duration. | Countdown respects earlier bound. | | |
| P08-027 | Timer persistence after refresh. | Started attempt | Wait for Saved then reload and Continue. | Original deadline retained. | | |
| P08-028 | Timer persistence after login. | Started attempt | Save, log out, sign in again and Continue. | Same attempt and remaining window. | | |
| P08-029 | Client clock manipulation prevention. | Separate browser profile | Compare running timer and server deadline before and after browser clock emulation if available. Never change server clock. | No additional server time. | | |
| P08-030 | Previous and next question navigation. | Two questions | Use Next and Previous after answering. | Correct navigation and retained input. | | |
| P08-031 | Question palette. | Several prompts | Jump to unanswered question via numbered controls. | Active question and answered indicators change. | | |
| P08-032 | Mark for Review. | Open question | Mark for review, navigate away, save and resume. | Review flag persists. | | |
| P08-033 | Clear answer. | Answered prompt | Clear answer and wait for save. Resume. | Unanswered status restored. | | |
| P08-034 | Answer autosave. | Active run | Change a response and wait for server acknowledgement. | Saved shown only after response. | | |
| P08-035 | Answer restoration after refresh. | Confirmed save | Refresh and continue the attempt. | Saved selections and text restored. | | |
| P08-036 | Network interruption recovery. | Active run | Use browser offline mode. Edit, wait for failure, reconnect before deadline without reloading. | Failure visible and retry can persist. | | |
| P08-037 | Duplicate active attempt prevention. | Two tabs | Confirm same start in both tabs before submission. | No second active attempt. | | |
| P08-038 | Final submission confirmation. | Saved answers | Review counts, cancel Finish once, then confirm. | Timestamp and submission state shown. | | |
| P08-039 | Automatic timeout submission. | Short test window | Let countdown expire without pressing Finish. | Last persisted work finalized once. | | |
| P08-040 | Expiry while browser is closed. | Saved active attempt | Close browser and wait beyond deadline. Keep backend running, reopen history. | Timed out even without open tab. | | |
| P08-041 | Duplicate finalization prevention. | Submitted attempt | Repeat same final confirmation from stale tab. Check roster. | Same immutable attempt, no duplicate grade. | | |
| P08-042 | Answer modification after submission prevention. | Closed attempt | Try editing in stale tab after submission. | Server refuses further saves. | | |
| P08-043 | Single-choice automatic scoring. | Single-choice quiz | Answer correctly. Compare Faculty question marks. | Full assigned value. | | |
| P08-044 | Multiple-choice automatic scoring. | Multiple-choice quiz | Select only some keys on first paper and exact set on another. | Subset zero, exact set full. | | |
| P08-045 | True or False scoring. | Boolean quiz | Select configured key and inspect after submission. | Full configured value. | | |
| P08-046 | Unanswered question scoring. | Any paper | Leave a question blank and submit. | Zero on blank, no negative marks. | | |
| P08-047 | Mixed assessment evaluation. | Mixed paper | Submit objective and nonempty written answers. | Objective marks saved, final score pending. | | |
| P08-048 | Descriptive answer evaluation. | Submitted written work | Faculty opens attempt, enters marks and feedback, completes review. | Total computed from parts. | | |
| P08-049 | Reject negative marks. | Manual question | Try minus one. | No negative grade accepted. | | |
| P08-050 | Reject marks above maximum. | Manual question | Try one more than question value. | Invalid grade not saved. | | |
| P08-051 | Draft evaluation visibility restriction. | Mixed attempt | Save draft only. Inspect Student history and network response. | No draft score or feedback. | | |
| P08-052 | Result publication. | Completed attempts | Close paper after all submits. Release one and bulk release the rest. | Only complete results published. | | |
| P08-053 | Student result display. | Released result | Open Student history and detail. | Own percentage, outcome, timestamps and feedback. | | |
| P08-054 | Pass and fail calculation. | Threshold set | Compare score equal to threshold and another below it. | Equality passes, lower fails. | | |
| P08-055 | Percentage calculation. | Three-mark quiz | Award two of three and release. | 66.67 percent. | | |
| P08-056 | Correct-answer leakage prevention. | Active attempt | Inspect Student list, resume and save responses. Check unreleased history. | No key, model, private evaluation or hidden rubric. | | |
| P08-057 | Retake limit enforcement. | Limit reached | Try to start again. | Limit message and no extra attempt. | | |
| P08-058 | Authorized additional attempt. | Extra attempts enabled | Exhaust limit before close. Faculty authorizes one more. Refresh Student. | Exactly one more allowed. | | |
| P08-059 | Previous attempt history preservation. | Two completed attempts | Compare both numbers, times and scores. | Separate immutable records. | | |
| P08-060 | Question snapshot preservation. | Published assessment | Edit original bank question then view existing preview and attempt. | Existing wording, order and marks preserved. | | |
| P08-061 | Unauthorized result modification prevention. | Admin and other Faculty | Inspect review controls and attempt unauthorized grade access. | No permitted change. | | |
| P08-062 | Cross-course access prevention. | Unenrolled account | Try copied assessment details. | No access. | | |
| P08-063 | Cross-batch access prevention. | Wrong allocated batch | Try batch-restricted details and Continue. | Denied. | | |
| P08-064 | Other Student answer access prevention. | Two eligible Students | Compare histories. Request another attempt ID with second account. | No other answers or scores. | | |
| P08-065 | Expired enrollment restriction. | Existing expired enrollment | Open prior assessment and try resuming. | Protected access denied. | | |
| P08-066 | Admin performance reports. | Admin dashboard | Filter results, inspect grouped averages, absence and pending review. | Only released scores contribute to outcomes. | | |
| P08-067 | CSV report export. | Authorized report | Apply Student or subject filter, download CSV and compare. | Only matching scoped rows. | | |
| P08-068 | Mobile examination responsiveness. | Mobile and tablet | Use timer, palette, inputs and Finish. Check narrow layout and keyboard. | Controls usable without overlap. | | |
| P08-069 | Existing assignment functionality preservation. | Existing assignment | Check history, attachment and grade. | Prior work preserved. | | |
| P08-070 | Existing learning progress preservation. | Existing lecture | Compare saved progress before and after attempt. | Assessment does not change lecture progress. | | |
| P08-071 | Existing digital library preservation. | Existing book | Open saved title and prior bookmark. | Library remains accessible. | | |
| P08-072 | Existing payment and enrollment preservation. | Existing Test Mode enrollment | Compare validity, batch and transaction history before and after quiz. | No new payment or enrollment change. | | |
| P08-073 | Correction history | Submitted written attempt | Correct a grade with reason, then release again. | Earlier result retained in audit and replacement visible. | | |
| P08-074 | Stale autosave | Two tabs | Edit both from same revision, wait for save responses. | Stale tab reports conflict without overwriting. | | |
| P08-075 | Closing boundary | Late start | Begin near closing time and let window end. | No extension beyond scheduled end. | | |
