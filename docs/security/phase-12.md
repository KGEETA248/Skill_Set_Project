# Analytics access

The router follows authenticate and changed. The server derives the role and user ID on every request and validates the report allowlist independently for exports. Zod bounds date ranges, search, sorting direction, page and unknown keys. SQL uses bound filter values. Sort expressions select JSON fields by parameter. Dynamic SQL structure comes from fixed report definitions and validated direction. Summary and drill-down access is Development-only.

Admin has operational and financial reports. Faculty have current assignment and batch checks, authored task and contribution checks and no payment report. Student facts use the authenticated owner. No Student selector grants access. Aggregate chat returns UTC days and counts. No message bodies, ticket notes, answer keys, authentication data, PDF tokens or environment values are selected. Development payment references are limited to Admin and the payer.

The API returns no-store responses. React Query keys include identity, role and query string with immediate removal when unused. Refresh reruns authorization. Admin report queries and all CSV requests are audited without submitted search terms. Exports cap rows, quote cells, double quotes, normalize line breaks and neutralize formula prefixes. Keep exports private. Revalidate role loss, cross-batch access and spreadsheet behavior manually before approval.
