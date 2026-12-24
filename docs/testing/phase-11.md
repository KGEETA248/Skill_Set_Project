# Phase 11 · Manual acceptance

Start the existing Development application with `npm.cmd run dev` at the project root. Use separate browser profiles for Admin (A), currently assigned Faculty (F), enrolled Student (S) and an unrelated comparison user. P means signed out. Prepare disposable approved QA courses and Test Mode enrollments. Never alter real marks or payments to force a result. Prefer pre-existing fixtures for expired, corrected, revoked or failure states.

1. Review [Admin completion](http://localhost:5173/admin/certificates) and [course configuration](http://localhost:5173/admin/courses).
2. Compare [Faculty scope](http://localhost:5173/faculty/certificates) with [My Courses](http://localhost:5173/student/courses).
3. Allow at least two Development worker cycles, then refresh [My Certificates](http://localhost:5173/student/certificates). Existing eligible records can be recalculated by Admin.
4. Check [verification](http://localhost:5173/verify-certificate) before and after lifecycle changes. Use a local QR decoder because localhost on a phone refers to the phone.
5. Use only authorized test records for irreversible actions. Leave cases pending if their fixtures or permission are unavailable. Use opt-in mail only with an approved mailbox. Record sanitized evidence.

| ID | Feature | Preconditions | Steps | Expected result | Actual result | Pass/fail |
|---|---|---|---|---|---|---|
| P11-001 | Admin completion dashboard. | A · QA course | Open Course completion and compare dashboard totals with filtered enrollments | Totals reflect real rows |  |  |
| P11-002 | Existing completion criteria retrieval. | A · QA course | Open Admin Courses and inspect the selected course requirements | Counts, minimum and version match the saved configuration |  |  |
| P11-003 | Configure valid completion criteria. | A · QA course | Edit counts, then select a course-wide activity and save | A new version appears with a matching preview |  |  |
| P11-004 | Reject invalid percentage. | A · QA course | Enter 101 or -1 as a percentage and try saving | Save prevented or rejected |  |  |
| P11-005 | Reject unrelated mandatory activities. | A · QA course | Compare two courses and attempt a foreign mandatory ID using the Admin API | No unrelated item can be saved |  |  |
| P11-006 | Empty criteria handling. | A · QA course | Use a QA course with all zero counts and no mandatory items or progress | No certificate and an unmet configuration condition |  |  |
| P11-007 | Student learning progress retrieval. | S · QA enrollment | Compare My Courses with the server-recorded lecture summary | Only recorded completions count |  |  |
| P11-008 | Required lecture completion validation. | S · QA enrollment | Finish a required QA lecture normally then refresh after the worker cycle | Lesson qualifies only when marked complete |  |  |
| P11-009 | Required assignment completion validation. | S · QA enrollment | Compare a missing submission with a submitted draft | Neither qualifies without release |  |  |
| P11-010 | Released assignment marks validation. | S · QA enrollment | Release a QA assignment evaluation through its normal workflow | Only the released score is used against the minimum |  |  |
| P11-011 | Required assessment completion validation. | S · QA enrollment | Inspect a required quiz or exam before submitting | Outstanding activity remains visible |  |  |
| P11-012 | Released examination marks validation. | S · QA enrollment | Inspect after releasing the latest submitted test assessment | Both paper and course pass conditions apply |  |  |
| P11-013 | Pending evaluation eligibility prevention. | S · QA enrollment | Submit a retake without releasing its result | An older passing attempt cannot substitute |  |  |
| P11-014 | Incomplete course eligibility prevention. | A · QA course | Review an enrollment missing one condition and recalculate | No award is created |  |  |
| P11-015 | Successful course completion. | S · QA enrollment | Complete outstanding QA work through normal learning flows | An immutable completion appears once |  |  |
| P11-016 | Completion requirements checklist. | S · QA enrollment | Expand requirements and compare each count with its item rows | Outstanding checks remain distinct from lecture coverage |  |  |
| P11-017 | Student eligibility status. | S · QA enrollment | Compare course status with certificate status | Eligibility and generation have distinct indicators |  |  |
| P11-018 | Faculty scoped completion monitoring. | F · scoped fixtures | Inspect Faculty assignment labels and Student rows | Roster follows current teaching scope |  |  |
| P11-019 | Unauthorized Faculty scope prevention. | F · scoped fixtures | Sign in as an unrelated Faculty member and open the roster | No foreign marks or certificate downloads |  |  |
| P11-020 | Automatic certificate generation. | A · QA course | Observe after final requirement is satisfied and worker runs | PDF generated without approval steps |  |  |
| P11-021 | Unique certificate number. | A · QA course | Compare two QA certificates | Numbers are distinct and unpredictable |  |  |
| P11-022 | Duplicate certificate issuance prevention. | A · QA course | Recalculate the same eligible enrollment in two Admin windows | One valid issuance and no duplicate initial number |  |  |
| P11-023 | Certificate generation failure recovery. | A · QA course | With an isolated failed generation fixture restore the dependency and retry | Failure has no download and retry retains the number |  |  |
| P11-024 | Certificate template preview. | A · QA course | Save an approved template and open the preview | Watermarked preview reflects saved fields |  |  |
| P11-025 | Certificate PDF generation. | S · QA enrollment | Open a valid document and inspect page count and content type | One landscape PDF with correct MIME type |  |  |
| P11-026 | Student name rendering. | S · QA enrollment | Compare controlled display name with the PDF | Name matches and wraps within bounds |  |  |
| P11-027 | Long course title rendering. | S · QA enrollment | Use a QA course with a long title before earning the award | No overlap or clipping |  |  |
| P11-028 | Certificate issue date accuracy. | S · QA enrollment | Compare issue and completion dates with recorded UTC instants | Both dates match their respective fields |  |  |
| P11-029 | QR code generation. | S · QA enrollment | Scan the preview and an issued test QR locally | Issued QR contains the configured verification path |  |  |
| P11-030 | Authorized PDF download. | S · QA enrollment | Download from the owning Student account | Private PDF opens and filename matches number |  |  |
| P11-031 | Student My Certificates page. | S · QA enrollment | Open My Certificates after sign-in | Own history or a clear empty state |  |  |
| P11-032 | Unauthorized certificate download prevention. | S · QA enrollment | Try a copied QA PDF URL under a second Student and Faculty | No file returned |  |  |
| P11-033 | Public verification page. | P · test identifier | Open verification signed out | Public search available |  |  |
| P11-034 | Valid certificate verification. | P · test identifier | Enter a valid test number | VALID and test label displayed |  |  |
| P11-035 | Invalid certificate verification. | P · test identifier | Enter a random nonexistent number | NOT FOUND without private data |  |  |
| P11-036 | QR verification navigation. | P · test identifier | Follow a QR link on the same machine | Verification resolves automatically |  |  |
| P11-037 | Verification privacy restrictions. | P · test identifier | Inspect verification fields and links | No identity, internal IDs, grades or PDF link |  |  |
| P11-038 | Verification rate limiting. | P · test identifier | Review rate-limit behavior only in a separately approved isolated environment | Requests exceeding 40 per 15 minutes return 429 |  |  |
| P11-039 | Certificate correction. | A · QA course | Correct a QA certificate with approved name, reason and confirmation | New pending version records authorized actor and reason |  |  |
| P11-040 | Certificate reissuance. | A · QA course | Wait for replacement and compare original and new PDF | New number and original completion preserved |  |  |
| P11-041 | Replaced certificate verification. | P · test identifier | Verify original identifier after replacement | REPLACED |  |  |
| P11-042 | Certificate revocation. | A · QA course | Revoke a valid QA certificate with a reason and explicit confirmation | Valid status removed and event recorded |  |  |
| P11-043 | Revoked certificate verification. | P · test identifier | Verify revoked number in a signed-out profile | REVOKED and no download |  |  |
| P11-044 | Certificate audit history. | A · QA course | Inspect Admin History and verification counters | Actions, dates, actor and reasons match |  |  |
| P11-045 | Completion criteria version preservation. | A · QA course | Change criteria on the QA course after issuance | Original snapshot, PDF and validity retained |  |  |
| P11-046 | Development certificate watermark. | S · QA enrollment | Inspect PDF, preview, portal and verification | Development test labeling visible |  |  |
| P11-047 | Certificate issuance notification. | S · QA enrollment | Check notification centre after generation | Portal notification arrives without PDF token |  |  |
| P11-048 | Notification deduplication. | S · QA enrollment | Recalculate and refresh inbox after two worker cycles | No repeated award notification |  |  |
| P11-049 | Approved email notification. | S · QA enrollment | With an approved controlled recipient opt in before a new award | One message per approved event and actual mailbox receipt verified |  |  |
| P11-050 | Admin certificate reports. | A · QA course | Filter by course, batch, name, status and number | Filtered rows and counts agree |  |  |
| P11-051 | Completion report CSV export. | A · QA course | Export filtered rows and inspect formula-like names as text | Escaped CSV without private verification tokens |  |  |
| P11-052 | Expired course access handling. | S · QA enrollment | Use a QA enrollment with expired access and existing valid certificate | Earlier document remains downloadable and review is visible |  |  |
| P11-053 | Mobile responsiveness. | S · QA enrollment | Inspect each role on mobile and tablet using keyboard navigation | Fields, controls and cards remain accessible |  |  |
| P11-054 | Existing payment and enrollment preservation. | S · QA enrollment | Compare Test Mode payment history and allocation before and after recalculation | No order, payment or enrollment changes |  |  |
| P11-055 | Existing lecture progress preservation. | S · QA enrollment | Compare learning progress before and after recalculation alone | No lecture writes |  |  |
| P11-056 | Existing assignment marks preservation. | S · QA enrollment | Compare released assignment score before and after recalculation | No marks changed |  |  |
| P11-057 | Existing assessment marks preservation. | S · QA enrollment | Compare published assessment result before and after recalculation | No result changes |  |  |
| P11-058 | Existing notification functionality preservation. | S · QA enrollment | Check previous alert categories and preferences after adding certificate alerts | Existing settings and links remain available |  |  |
| P11-059 | Withdrawn requirement | A · QA course | Withdraw a mandatory activity on an unfinished test course | Missing mandatory work blocks completion |  |  |
| P11-060 | Confirmation guard | A · QA course | Attempt reissue with empty reason or omitted confirmation | Request rejected and original unchanged |  |  |
