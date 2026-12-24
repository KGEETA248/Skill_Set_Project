# Phase 12 manual acceptance

Run `npm.cmd run dev` from the project root. Use separate profiles at http://localhost:5173/login for controlled Development accounts. Use one Admin, an assigned Faculty member, an unrelated instructor, a paid enrolled Student and an unrelated Student. Use existing approved historical records. Do not change real marks, trigger payments or send email to fill data gaps. If fixtures are missing keep both result fields blank and note the dependency separately.

1. Start at the role dashboard and note UTC time, course, batch, subject, current assignment and existing management-page counts. Confirm dashboard identity before comparing.
2. Use Reports Centre in the same role. Start with All, apply named filters and record the matching count before paging. Compare like populations and date fields using the [metric definitions](../analytics/metric-definitions.md).
3. Compare exports only in a private local location. Never commit downloads. Use controlled formula-like names already approved for testing. For access checks use the comparison profile's own session and the documented API route. Never copy tokens or cookies.
4. For missing-data and edge cases use pre-existing approved fixtures covering silent dates, multiple revisions, refunds, unclassified orders, no released grades and revoked or replaced test certificates. Check the zero denominator separately from zero qualifying rows with a positive denominator.

| ID | Feature | Role | Preconditions | Steps | Expected result | Actual result | Pass/fail |
|---|---|---|---|---|---|---|---|
| P12-001 | Admin dashboard loading. | Admin | Development fixtures | Open Dashboard then refresh the overview | Cards load, timestamp updates and management links work |  |  |
| P12-002 | Registered Student count accuracy. | Admin | Development fixtures | Compare Students matching, verified and ACTIVE status to the account directory | Counts include unverified registrations only where applicable |  |  |
| P12-003 | Faculty count accuracy. | Admin | Development fixtures | Compare Faculty ledger and active subset with directory | One row per Faculty account |  |  |
| P12-004 | Course count accuracy. | Admin | Development fixtures | Compare catalogue including drafts and archived courses with current cards | Published and draft counts remain separate |  |  |
| P12-005 | Enrollment count accuracy. | Admin | Development fixtures | Compare enrollment rows and active subset with verified orders | Only confirmed enrollment records contribute |  |  |
| P12-006 | Date-range filtering. | Admin | Development fixtures | Select each UTC preset on Students and inspect first and last timestamps | Start included and next day excluded |  |  |
| P12-007 | Custom date validation. | Admin | Development fixtures | Try reversed dates, then more than 366 inclusive days | Validation rejects both and allows recovery |  |  |
| P12-008 | Enrollment trend chart. | Admin | Development fixtures | Choose Enrollments with two or more observed days and compare daily values | Counts agree and missing days are not connected |  |  |
| P12-009 | Unique Student counting. | Admin | Development fixtures | Filter to a learner with multiple paid courses | Matching enrollments exceed unique learners |  |  |
| P12-010 | Course-wise enrollment report. | Admin | Development fixtures | Select one course on Enrollments and compare Courses | All-time enrollment count agrees |  |  |
| P12-011 | Active enrollment report. | Admin | Development fixtures | Set Active on Enrollments and compare access end times | Only unexpired records remain |  |  |
| P12-012 | Pending batch allocation report. | Admin | Development fixtures | Choose Pending allocation and compare with paid queue | No reserved-only seat is described as allocated |  |  |
| P12-013 | Payment transaction report. | Admin | Test ledger | Open Payments and compare each reference with Payment History | One order per row and unverified orders distinguished |  |  |
| P12-014 | Captured payment calculation. | Admin | Test ledger | Filter TEST and sum verified gross values using exact INR | Simulated gross equals captured amount before refunds |  |  |
| P12-015 | Refund amount calculation. | Admin | Test ledger | Compare a previously refunded fixture with the provider-backed ledger | Latest cumulative refund appears once |  |  |
| P12-016 | Net collection calculation. | Admin | Test ledger | Subtract cumulative refunds from simulated gross | Result agrees to the paise and is not called profit |  |  |
| P12-017 | Razorpay Test Mode separation. | Admin | Test ledger | Compare TEST and UNKNOWN filters and inspect the banner | Neither unknown nor simulated amounts enter production |  |  |
| P12-018 | Production revenue excludes test payments. | Admin | Test ledger | Inspect production card with only Development fixtures | Production shows INR 0.00 |  |  |
| P12-019 | Currency separation. | Admin | Test ledger | Inspect currencies and headings across payment reports | Only schema-supported INR included and units explicit |  |  |
| P12-020 | Payment report filtering. | Admin | Test ledger | Combine course, status and mode then clear | Rows and totals follow the filters |  |  |
| P12-021 | Batch capacity accuracy. | Admin | Development fixtures | Compare Batches capacity with batch management | Capacity is identical |  |  |
| P12-022 | Reserved seat counting. | Admin | Development fixtures | Compare a reserved seat and a previously allocated fixture | Each order occupies exactly one category |  |  |
| P12-023 | Batch occupancy calculation. | Admin | Development fixtures | Compute allocated divided by capacity and compare utilization | Utilization additionally includes reservations |  |  |
| P12-024 | Course performance analytics. | Admin | Development fixtures | Sort Courses by enrollments then compare completed rows | Completion is enrollment based and missing lectures are visible |  |  |
| P12-025 | Faculty contribution analytics. | Admin | Development fixtures | Compare Faculty counts with authored resources and active assignments | Activity is attributed without subjective scores |  |  |
| P12-026 | Recorded lecture statistics. | Admin | Development fixtures | Filter Content by lecture and published | Each item appears once |  |  |
| P12-027 | Learning progress accuracy. | Admin | Development fixtures | Compare viewed percentage with distinct playback on current file | Repeated playback does not multiply viewership |  |  |
| P12-028 | Library activity statistics. | Admin | Development fixtures | Compare Books with Library activity filtered to downloads | Downloads and views remain distinct |  |  |
| P12-029 | Unique library reader counting. | Admin | Development fixtures | Inspect a controlled repeat-view fixture | One reader for multiple views |  |  |
| P12-030 | Assignment submission report. | Admin | Released and pending work | Select Assignments by course and compare recipient list | Each eligible learner-task pair appears once |  |  |
| P12-031 | Assignment revision counting. | Admin | Released and pending work | Inspect a submitted revision | Latest submitted version only, revised count reflects it |  |  |
| P12-032 | Pending assignment evaluation report. | Admin | Released and pending work | Filter Awaiting evaluation and inspect marks | Unreleased grades are blank |  |  |
| P12-033 | Released assignment marks calculation. | Admin | Released and pending work | Calculate mean of released rows for one assignment | Only released scores enter the average |  |  |
| P12-034 | Examination attempt statistics. | Admin | Released and pending work | Compare Attempts with assessment starts and submissions | Timeout is distinguished from a normal submission |  |  |
| P12-035 | Published assessment result reporting. | Admin | Released and pending work | Find an unreleased paper and a released one | Only the released row exposes a score |  |  |
| P12-036 | Pass-rate calculation. | Admin | Released and pending work | Use a cohort with pass and fail outcomes | Passes divided by passes plus failures matches report |  |  |
| P12-037 | Zero-denominator handling. | Admin | Released and pending work | Filter to no published graded results | Undefined rate shows No data |  |  |
| P12-038 | Retake aggregation accuracy. | Admin | Released and pending work | Inspect a learner with multiple attempts | Latest submitted result governs and all attempts remain in history |  |  |
| P12-039 | Doubt monitoring statistics. | Admin | Development fixtures | Compare Doubts with Communication Reports using the same dates | Statuses and first reply measures agree |  |  |
| P12-040 | Support ticket statistics. | Admin | Development fixtures | Filter Support by priority and category | Visible counts match tickets and no notes appear |  |  |
| P12-041 | Notification delivery status. | Admin | Development fixtures | Review Notifications SENT and failure rows and Reminders | SMTP acceptance is distinct from delivery and pending configuration is clear |  |  |
| P12-042 | Private communication data protection. | Admin | Development fixtures | Inspect Messages and its CSV | Only daily counts appear without senders or text |  |  |
| P12-043 | Course completion rate. | Admin | Development fixtures | Compare cohort completion percentage with earned records | Completed enrollment counted once |  |  |
| P12-044 | Certificate status counts. | Admin | Development fixtures | Filter Certificates through issued, failed and revoked fixtures | Statuses reflect documents rather than unique achievements |  |  |
| P12-045 | Test certificate separation. | Admin | Development fixtures | Review certificate rows and exported environment field | Every document identified as Development test data |  |  |
| P12-046 | Faculty dashboard. | Faculty | Separate controlled profiles | Open Faculty dashboard and follow each quick action | Current assigned academic scope and relevant tasks appear |  |  |
| P12-047 | Faculty academic scope restriction. | Faculty | Separate controlled profiles | Compare with a second controlled instructor assigned to another batch | No unrelated Student rows or foreign grades |  |  |
| P12-048 | Faculty assignment reports. | Faculty | Separate controlled profiles | Open Assignments and compare Faculty submission roster | Only authorized activities and recipients are visible |  |  |
| P12-049 | Faculty examination reports. | Faculty | Separate controlled profiles | Compare assessment rows to the Faculty grade screen | Unreleased evaluations show no marks |  |  |
| P12-050 | Unauthorized financial report prevention. | Faculty | Separate controlled profiles | Try the Admin Payments report URL under Faculty login | Server denies the request |  |  |
| P12-051 | Student dashboard. | Student | Separate controlled profiles | Open Student dashboard and inspect reminders, alerts and links | All personal widgets reflect only that account |  |  |
| P12-052 | Student learning progress. | Student | Separate controlled profiles | Follow Continue learning then compare Learning report | Current progress matches authorized course records |  |  |
| P12-053 | Student assignment performance. | Student | Separate controlled profiles | Compare assignment scores against released feedback | Missing work never appears as zero marks |  |  |
| P12-054 | Student assessment performance. | Student | Separate controlled profiles | Review assessment scores and Attempts for a retake | No answer keys and no unreleased marks |  |  |
| P12-055 | Student certificate summary. | Student | Separate controlled profiles | Compare completed courses and valid test certificates with My Certificates | Counts remain distinct |  |  |
| P12-056 | Unauthorized Student report prevention. | Student | Separate controlled profiles | Try adding a second Student ID to the report query in your own session | Parameter rejected and no other records returned |  |  |
| P12-057 | Report search. | Each permitted role | Development fixtures | Search for a distinctive test course fragment and clear | Matching count narrows then restores |  |  |
| P12-058 | Report sorting. | Each permitted role | Development fixtures | Sort an available numeric column in both directions | Numerical order correct with missing values last |  |  |
| P12-059 | Report pagination. | Each permitted role | Development fixtures | With over 20 matching rows move forward then back | Stable pages and total matching count |  |  |
| P12-060 | CSV export. | Each permitted role | Development fixtures | Export a filtered table of at most 1000 rows | CSV has column headings and one row per result |  |  |
| P12-061 | Export respects active filters. | Each permitted role | Development fixtures | Compare CSV after course and date filtering with all matching pages | Sort order and filtered population agree |  |  |
| P12-062 | Unauthorized export prevention. | Faculty | Development fixtures | Request a restricted payment export while signed in as Faculty | No file or restricted information returned |  |  |
| P12-063 | CSV formula injection prevention. | Each permitted role | Development fixtures | Export a fixture whose display name starts with a spreadsheet operator | Value is quoted and neutralized as text |  |  |
| P12-064 | Dashboard and report count consistency. | Each permitted role | Development fixtures | Use identical filters on dashboard analysis and Reports Centre | Summary metrics and row totals agree |  |  |
| P12-065 | Empty data handling. | Each permitted role | Development fixtures | Search for a nonexistent course | Clear empty state and no fabricated chart |  |  |
| P12-066 | API failure handling. | Each permitted role | Development fixtures | Use browser offline mode locally then restore and retry | Error and retry controls recover |  |  |
| P12-067 | Mobile dashboard responsiveness. | Each permitted role | Development fixtures | Resize through phone, tablet and desktop widths | No page overflow and all controls usable |  |  |
| P12-068 | Chart readability. | Each permitted role | Development fixtures | Inspect chart titles, units and values and navigate by keyboard | Legends and text equivalents agree with charts |  |  |
| P12-069 | Large report pagination. | Each permitted role | Development fixtures | Use an approved large fixture and request an over-limit export | Pages bounded and oversized export rejected |  |  |
| P12-070 | Previous-phase functionality preservation. | Each permitted role | Development fixtures | Follow existing role links to payments, lessons, library, grades, doubts and certificates | Existing routes and role protections remain functional |  |  |
| P12-071 | Unknown mode | Admin | Historical capture without order-specific evidence | Select UNKNOWN and export | Visible for review, excluded from production and simulated sums |  |  |
| P12-072 | Group comparisons | Faculty | Two assigned groups | Compare subject and batch tables with unfiltered eligible detail | Each pair contributes once to its own group |  |  |
| P12-073 | UTC midnight | Admin | Two registrations straddling UTC midnight | Select a one-day custom range then the next day | Each registration is included once |  |  |
| P12-074 | Current-state boundary | Admin | Batches report | Compare current capacity with the management page and request a historical period through the API | Current totals agree and historical reconstruction is refused |  |  |
| P12-075 | Numeric monetary ordering | Admin | Multiple different order sizes | Sort gross both directions | 9.00 precedes 100.00 ascending. Missing amounts remain last |  |  |
