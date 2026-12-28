# Protected Vercel staging

Use one workspace-root project with a Vite frontend and a future same-origin Express function under /api/v1. Same-origin requests preserve PostgreSQL-backed sessions, browser cookies and CSRF. A two-project setup would require an explicit same-origin proxy or cross-origin session changes. No project has been linked.

Set project root to repository root, framework preset to Vite, Node.js to 22.x, install command to npm ci, build to npm run build and output to frontend/dist. Root npm workspaces supply the frontend dependencies. Backend function and region are pending. Select a region near the approved staging Neon compute. Production needs a separate release decision.

Before uploading, confirm the Vercel team, commercial-use eligibility, deployment protection scope, usage limits and billing. Apply Vercel Authentication to the chosen staging deployment before first upload. Verify unauthorized visitors are challenged. Current frontend routing serves existing assets first, rejects reserved API paths and falls back to the SPA for deep links. Provision no remote assets until approvals are recorded. Do not send the local Development database URL or contents to Vercel.

Express app.js constructs routes and server.js owns the listener and jobs. A future Vercel handler must export the app without starting the listener, retain the runtime permission check, trust the platform proxy for HTTPS cookies, preserve raw signed webhook bytes and pass an actual Vercel build. Existing payment, reporting and worker gates depend on Development mode. A staging-specific feature policy must preserve Test Mode while enabling secure cookies. Do not run the full local server as a function.

- [Vercel Express](https://vercel.com/docs/frameworks/backend/express)
- [Deployment Protection](https://vercel.com/docs/deployment-protection)
- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Neon pooling](https://neon.com/docs/connect/connection-pooling)

## Preview function implementation

The repository now includes api/v1/[...path].js. Vercel serves static files and API functions before the React fallback. The function imports Express on demand, enables the single trusted Vercel proxy hop and runs only when VERCEL_ENV is preview. Use NODE_ENV=production for Preview. It applies HTTPS session cookies and the existing database permission checks. Reserve the production target for a separate release. Development-only modules retain their existing gates. Storage, worker, checkout and webhook acceptance still require implementation or verification.

For a private CLI Preview, use your personal scope and enable Vercel Authentication with Standard Protection before uploading. Use vercel link from the workspace root to create or select the protected project. Enter the isolated runtime database, session secret and HTTPS origin as Preview variables privately. Once protected Preview settings and staging credentials exist, run vercel deploy from the root. Confirm the printed Preview URL challenges signed-out requests before opening the login page. Avoid a production alias.
