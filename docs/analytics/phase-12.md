# Dashboard and Reports Centre

Run `npm.cmd run dev` at the project root. Use the existing dashboard or Reports Centre link after signing in. Current overview cards are independent of the selected report. Select a report, choose filters and press Apply filters. UTC period boundaries are documented in the [metric catalogue](metric-definitions.md). Sort through table headings and use Refresh report for a new database snapshot. Refresh overview separately. Export includes all matching pages up to 1,000 rows and respects applied filters. Concurrent domain changes can change results between refresh and export.

Use the existing payment ledger for receipts and invoices, the learning and library pages to resume work, the academic report pages for individual grading workflows and the completion page for current requirements and eligibility. Existing Communication Reports provides ticket queue and failure drill-downs. The centre adds one cross-domain reporting interface.

SVG and native progress elements avoid a new chart dependency. Daily charts use observed dates, status rings include matching rows, and comparison bars use the first eight applicable rows on the sorted page. Daily values, visible legends and the report table provide text alternatives. Empty groups are omitted. On small screens use the responsive table layout. No automated tests or browser exercise was performed.
