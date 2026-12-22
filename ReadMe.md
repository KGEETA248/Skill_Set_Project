# Skill Set

Skill Set is an online tutorial and learning management platform for Admin, Faculty and Student users. Phase 00 supplies a development landing page and health API. The [architecture](architecture.md) describes future scope. No business modules, accounts, migrations or production deployment are included.

## Local setup

Use Git, Node 24 LTS (.nvmrc) or the installed Node 26, npm 11 and optionally VS Code. Run these PowerShell commands from the repository root. On other shells use npm in place of npm.cmd.

```powershell
npm.cmd ci
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm.cmd run dev
```

Open http://localhost:5173 and press **Check connection**. Stop with Ctrl+C. Restart after environment changes. For independent processes, use separate terminals with `npm.cmd run dev:backend` and `npm.cmd run dev:frontend`. Run `npm.cmd run lint` for static checks and `npm.cmd run build` to produce frontend/dist.

## How it fits together

Two npm workspaces share a lockfile. React Router renders the JavaScript SPA. Vite with Tailwind CSS proxies /api/v1 to Express at http://localhost:5000. The modular monolith uses a single server-side pg pool. Production needs its own same-origin reverse proxy.

- frontend/.env contains public VITE_APP_NAME and VITE_API_BASE_URL only. Keep the relative path /api/v1 for local development.
- backend/.env uses Node's environment loader. NODE_ENV defaults to development, PORT to 5000, APP_ORIGIN to http://localhost:5173 and LOG_LEVEL to info. If changing PORT update the proxy target in frontend/vite.config.js. APP_ORIGIN is validated and reserved for future origin checks. Leave SESSION_SECRET empty until sessions are approved.
- In an authorized development Neon project, choose the development branch, database and application role in Connect. Enable pooling and privately put the pooled URL (hostname containing -pooler) in backend/.env as DATABASE_URL. Use the direct URL with pooling off and separate migration privileges only as DATABASE_URL_UNPOOLED for future migration tooling. Leave it blank now. Never share or commit credentials.
- The pool uses explicit connection fields and verified TLS. URL query options do not override TLS settings. See [pg SSL configuration](https://node-postgres.com/features/ssl) and [Neon pooling](https://neon.com/docs/connect/connection-pooling).

| GET endpoint | Expected behavior |
| --- | --- |
| /api/v1/health/live | 200 with data.status live, independent of Neon |
| /api/v1/health/ready | 200 with data.status ready and database connected after SELECT 1, otherwise 503 DATABASE_UNAVAILABLE |

Database setup and manual verification are pending. See the [Phase 00 report and walkthrough](docs/phase-reports/phase-00-report.md).
