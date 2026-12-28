# Protected staging manual worksheet

All cases are NOT TESTED. Begin after approved deployment. Share the protected URL through the approved access method and use separate Admin, Faculty and Student profiles. Enter credentials privately. Record expected and observed behavior, time, sanitized evidence and PASS, FAIL, BLOCKED or NOT TESTED.

|Area|Steps and expected result|
|---|---|
|Protection and routing|Open from a signed-out browser. Confirm protection. Sign in to staging. Check HTTPS, live and ready. Refresh login and nested role routes. Unknown API paths must not return SPA HTML.|
|Identity|Register an approved test recipient, verify email, log in with each role, refresh, recover password and sign out. Check secure cookie, session and CSRF enforcement.|
|Academic and communication|Use Phase 13 journeys J02 and J04–J11 for publication, allocation, learning, library, assignments, exams, messaging, notices, support, awards and reports. Check unrelated course and batch denial.|
|Private media|Observe quarantine, scanner rejection or approval, protected download, video seeking, PDF rendering and replacement. Keep blocked without approved storage and scanner.|
|Test checkout|Obtain transaction approval. Verify Test coupon, capture, webhook replay, reconciliation, enrollment, batch, receipt and invoice. Check Test classification and single entitlement.|
|Operational recovery|Observe due jobs across retry, inspect sanitized logs and confirm isolation from Development and Production.|
