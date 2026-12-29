# Phase 14 · Deployment preparation

**DEPLOYMENT BLOCKED — CONFIGURATION REQUIRED**

Local checkpoint c4d77f7 on phase/13-integration-stabilization. Deployment branch phase/14-vercel-deployment. No Git remote was configured during audit. Frontend and backend project IDs and URLs are pending. No protected deployment, production release, provider transaction or webhook delivery recorded. Protected staging requires an approved Vercel team and plan, verified access protection, isolated Neon staging and private credential entry.

The local restricted database role previously passed its permissions contract. Stage A still needs its own runtime login verification. The frontend workspace builds to frontend/dist. The deployment configuration is static and protects API paths from SPA fallback. The Express API, storage and worker adaptation remain pending. Local files and Defender cannot support persistent cloud media. Function payload limits prevent existing large upload routes. Express server timers cannot provide durable hosted scheduling. Gmail SMTP delivery and authenticated staging sessions remain untested. Test Mode and reservation settings have no Stage A configuration yet.

See [architecture and setup](../deployment/vercel-deployment-guide.md), [environment settings](../deployment/environment-variables.md), [storage](../deployment/storage-configuration.md), [jobs](../deployment/background-jobs.md), [manual checks](../testing/phase-14.md), [rollback](../deployment/rollback-guide.md) and [release gates](../deployment/production-readiness-checklist.md). Pricing depends on the selected plan, function and storage usage, and scanner coverage. No cost approved. Missing requirements source documents, payment session regression and manual acceptance remain open.

## Verification and account handoff

ESLint and the Vite build exited 0. All 64 backend JavaScript files passed syntax checks and the Express app imported with the Development configuration. The actual restricted Development pool passed permissions with 68 tables and zero truncatable. Vercel JSON parsed, Git whitespace passed and all 12 changed files passed the credential pattern scan. A Vercel platform build and manual workflows are pending.

The user approved personal non-commercial Hobby staging if eligible, schema-only Neon staging with sanitized fixtures and planning for private Blob and a scanner. Neither Vercel access nor a schema-only Neon creation method is available through the current tools. The Neon connector defaults to copying parent data, so it was not used. Standard Protection protects Preview and excludes production domains. Use only a protected Preview after confirming account settings. No plan upgrade or paid service approved.

The Preview-only Express function and filesystem-first routing are now prepared. Vercel packaging and live Preview verification remain pending.

## Preview database startup follow-up

The Vercel project skill_set_project has a general Preview DATABASE_URL and the deployment branch has no specific override. The previous deployment c75571d failed the runtime URL guard. The exact invalid field requires the updated runtime diagnostic. The authenticated Neon staging role passed role, ownership, schema CREATE, TEMPORARY and TRUNCATE checks. Changes cover backend/src/config/database.js and the deployment guides. No local credentials or database records changed.

See [deployment settings](../deployment/vercel-deployment.md) and [startup diagnostics and manual checks](../deployment/vercel-troubleshooting.md).
