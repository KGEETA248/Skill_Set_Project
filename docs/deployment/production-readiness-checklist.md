# Deployment prerequisites · no deployment authorized

|Area|Gate|Required evidence|
|---|---|---|
|Frontend build|READY|Local production artifact compiled. Hosting untested|
|Frontend hosting, SPA fallback and backend Node hosting|NEEDS USER APPROVAL|Choose providers, health and restart policy|
|Production Neon, connectivity and migration role|NEEDS USER APPROVAL|Separate database and least privilege, resolve SKS-BUG-007|
|Private video and document storage|NEEDS USER APPROVAL|Durability, protected streaming, encryption and retention|
|Production scanning|BLOCKED|Demonstrate fail-closed scanning, capacity and quarantine|
|Workers and mail queue|NEEDS CONFIGURATION|Ensure durable jobs, restart recovery, diagnostics and no duplicate delivery|
|Sessions, secrets and environment|NEEDS CONFIGURATION|Separate secret injection, session expiry, cookie security and rotation|
|Domain, HTTPS, CORS and proxy|NEEDS CONFIGURATION|Exact origin, certificate chain, proxy trust and CSRF|
|Gmail SMTP|NEEDS CONFIGURATION|Check account quota, sender, failure handling and sending policy without bulk mail|
|Razorpay production|BLOCKED|Test-only guard, merchant and finance approval, mode separation and reconciliation|
|Development runtime credential handoff|READY|Development grants applied, PUBLIC temporary access retained by approval. P13-063 passed on 28 December. Review TEMPORARY separately before production. Keep migration credentials under operator-only access|
|Reservation expiry|NEEDS USER APPROVAL|Disabled. Approve timing and prove provider reconciliation, late capture recovery and concurrency before activation|
|Public Test webhook|BLOCKED|Dedicated secret, approved reachability, replay evidence|
|Certificate URL and issuer|NEEDS USER APPROVAL|Public origin, privacy and replacement of Development-only issuer|
|Database and private file backups|BLOCKED|Coordinated snapshots, retention, recovery objectives and restore drill|
|Logging and monitoring|NEEDS CONFIGURATION|No secrets, alert on queue backlog, scan failure, payment exceptions and health|
|Migration and rollback|BLOCKED|Review forward repair and rehearsal in isolated restore before cutover|
|Enquiry, contact, policy and terms|NEEDS USER APPROVAL|Approve destination, legal text, retention and consent|
|Requirements and acceptance|BLOCKED|Obtain approved FRD, PRD, RTM, complete manual evidence and resolve release risks|

No providers selected, Production database opened or hosting provisioned. Keep deployment gated on a separate decision.

Phase 14 staging remains blocked on approved protection, isolated Neon, private storage, and a worker. See [Phase 14 report](../phase-reports/phase-14-report.md).
