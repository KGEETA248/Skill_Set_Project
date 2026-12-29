# Skill Set protected Preview

Use the existing Vercel project skill_set_project under k68chauhan-8707. Deploy phase/14-vercel-deployment as Preview with Vercel Authentication enabled. Vercel builds the workspace frontend and routes /api/v1 to api/skill-set.js.

Set DATABASE_URL privately for Preview to the complete pooled Neon URI for skill_set_staging_runtime in skill_set_staging. In Neon Connect select the lowercase production branch and the staging database and role. Include sslmode=require or sslmode=verify-full. Vercel supplies the Preview hostname for APP_ORIGIN. Retain the Preview SESSION_SECRET and system environment variables. Keep owner URLs, migration URLs and database secrets out of VITE_ variables and Git.

After changing Preview values, deploy again. Verify both health routes and the public catalogue before checking application login.
