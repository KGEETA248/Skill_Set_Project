-- Phase 13 Development only. For a new restricted login in a reviewed transaction.
-- No owner changes, PUBLIC changes or future table grants.
GRANT USAGE ON SCHEMA public TO skill_set_runtime;
GRANT SELECT ON public.comm_members, public.completion_activities TO skill_set_runtime;
GRANT SELECT, INSERT ON
 public.announcement_reads, public.assignment_evaluations, public.assignment_requests, public.award_templates, public.checkout_orders, public.completion_criteria, public.enrollments, public.fee_configurations, public.payment_mail, public.payments,
 public.assignment_events, public.audit_logs, public.certificate_events,
 public.course_awards, public.exam_events, public.failed_attempts,
 public.learning_events, public.library_events, public.material_access,
 public.payment_documents, public.payment_events, public.reconciliation_log,
 public.student_batch_changes, public.thread_events
TO skill_set_runtime;
GRANT SELECT, INSERT, UPDATE ON
 public.announcements, public.assessments,
 public.assignment_files,
 public.assignment_work, public.assignments, public.batches,
 public.certificates, public.chat_reads, public.comm_files,
 public.course_categories, public.course_coupons,
 public.courses, public.exam_attempts, public.exam_grants,
 public.exam_questions, public.faculty_assignments, public.faculty_profiles,
 public.learning_files, public.learning_items,
 public.lecture_progress, public.library_bookmarks, public.library_books,
 public.library_categories, public.library_files, public.library_mappings,
 public.library_progress, public.library_saved, public.modules, public.notice_jobs,
 public.notice_settings, public.notices,
 public.post_reports, public.posts, public.student_profiles, public.subjects,
 public.threads, public.tickets, public.topics, public.users
TO skill_set_runtime;
-- Price snapshots, provider payment references and confirmation times stay immutable.
GRANT UPDATE (refunded) ON public.payments TO skill_set_runtime;
GRANT UPDATE (batch_id,provider_id,expires_at,released_at,review_after) ON public.checkout_orders TO skill_set_runtime;
GRANT UPDATE (retry_at,sent_at,attempts) ON public.payment_mail TO skill_set_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
 public.completion_queue, public.email_verification_tokens,
 public.password_reset_tokens, public.sessions
TO skill_set_runtime;
-- Only sequences backing the application's own tables.
DO $grants$
DECLARE seq regclass;
BEGIN
 FOR seq IN
   SELECT DISTINCT s.oid::regclass FROM pg_class s
   JOIN pg_depend d ON d.objid=s.oid AND d.classid='pg_class'::regclass
    AND d.refclassid='pg_class'::regclass AND d.deptype IN ('a','i')
   JOIN pg_class t ON t.oid=d.refobjid
   WHERE s.relkind='S' AND t.relnamespace='public'::regnamespace
    AND has_table_privilege('skill_set_runtime',t.oid,'INSERT')
 LOOP
   EXECUTE format('GRANT USAGE ON SEQUENCE %s TO skill_set_runtime',seq);
 END LOOP;
END
$grants$;
