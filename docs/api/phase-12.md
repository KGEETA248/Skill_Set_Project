# Reporting API

Use a verified active Development session with the temporary password changed. Base path `/api/v1/me/analytics`. Standard data and error envelopes apply.

- GET / returns reports allowed for the session, refreshed, overview and Admin reminder configuration flags.
- GET /rows?report=Enrollments returns items, matching metrics, scoped filter choices, status distribution, observed daily counts, chart measure and time basis. 20 rows per page.
- GET /export?report=Enrollments runs the authorized query with the same applied filters and ordering, across pages. CSV attachment. Over 1,000 rows returns 413. Limit 15 requests per 15 minutes plus session throttling.

Use the exact report names returned by the first endpoint. Query keys include report, period, from, to, search, page, sort, direction, course, subject, batch, faculty, status, mode, kind, category, priority, coupon, reconciliation, refund_state and outcome. Facets are exact displayed values. Sort is a lowercase column key, direction asc or desc. Page starts at 1, maximum 10000. Search is literal case-insensitive substring matching. Unknown request keys fail schema validation.

Supported UTC periods are All, Today, Last 7 days, Last 30 days, Current month, Previous month, Current year and Custom. Supply both ISO calendar dates for Custom. Current reports accept All only. Invalid ranges return 400. A missing report is unavailable and a disallowed report returns 403. Protected results contain no session or authorization fields.
