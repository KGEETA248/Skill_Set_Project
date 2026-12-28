# Background processing

Local timers handle payment email, notifications, scheduled announcements, reminders, exam recovery, certificates and optional reservation review. Keep server timers local. A hosted worker or authenticated scheduled functions will claim bounded PostgreSQL batches using durable due times, transactional locks, idempotency and retry leases. Retain server-enforced exam deadlines when jobs run late. Match cadence to approved academic lead times and plan frequency limits. Confirm authorization, retry metrics and sanitized alerts before scheduling. Storage cleanup depends on approved private storage. Reservation expiry remains disabled. No hosted schedule is configured.

[Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
