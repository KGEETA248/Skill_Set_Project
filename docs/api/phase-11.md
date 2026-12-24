# Phase 11 HTTP API

Use Development sessions and the existing same-origin JSON and CSRF conventions. Base path /api/v1/me/awards. Account must be active and verified with any temporary password changed.

| Method | Path | Result |
|---|---|---|
| GET | / | Scoped records, checklist and certificate summaries. Admin receives template history and lifecycle events. Faculty receive assignments and scoped activity marks. |
| GET | /criteria/{course UUID} | Admin version history and available activities |
| GET | /preview | Admin saved template PDF with sample text |
| GET | /file/{certificate UUID} | Private PDF inline or ?download=1. Owner valid only, Admin including historical files. |
| POST | / | Admin action in JSON. 50 per 15 minutes plus normal session limits. |

- criteria takes course id, current version, progress percentage and mandatory activity UUID array. Existing course edit maintains base counts and minimum percentage.
- recalculate takes enrollment id. No client completion status is accepted.
- template takes heading, wording, logo boolean, #RRGGBB color, signer and designation. Leave the last two empty without explicit approval.
- retry takes failed certificate id. correct and revoke require certificate id, confirm true and reason of 5–120 characters. correct also takes the approved name.

Public GET /api/v1/public/verify-certificate?code=... accepts a number or random verification UUID. Rate limited to 40 requests per IP per 15 minutes. A QR fragment is resolved by the frontend. Results are VALID, REPLACED, REVOKED or NOT FOUND. No private file access.
