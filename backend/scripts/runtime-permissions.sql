-- Run in a read-only transaction as the proposed runtime role.
WITH objects AS (
 SELECT c.oid,c.relname,c.relkind,c.relowner FROM pg_class c
 WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','v','p')
), required AS (
 SELECT unnest(ARRAY['comm_members','completion_activities','announcement_reads','assignment_evaluations','assignment_requests','award_templates','checkout_orders','completion_criteria','enrollments','fee_configurations','payment_mail','payments','assignment_events','audit_logs','certificate_events','course_awards','exam_events','failed_attempts','learning_events','library_events','material_access','payment_documents','payment_events','reconciliation_log','student_batch_changes','thread_events','announcements','assessments','assignment_files','assignment_work','assignments','batches','certificates','chat_reads','comm_files','course_categories','course_coupons','courses','exam_attempts','exam_grants','exam_questions','faculty_assignments','faculty_profiles','learning_files','learning_items','lecture_progress','library_bookmarks','library_books','library_categories','library_files','library_mappings','library_progress','library_saved','modules','notice_jobs','notice_settings','notices','post_reports','posts','student_profiles','subjects','threads','tickets','topics','users','completion_queue','email_verification_tokens','password_reset_tokens','sessions']) AS name
), writable AS (
 SELECT unnest(ARRAY['announcements','assessments','assignment_files','assignment_work','assignments','batches','certificates','chat_reads','comm_files','course_categories','course_coupons','courses','exam_attempts','exam_grants','exam_questions','faculty_assignments','faculty_profiles','learning_files','learning_items','lecture_progress','library_bookmarks','library_books','library_categories','library_files','library_mappings','library_progress','library_saved','modules','notice_jobs','notice_settings','notices','post_reports','posts','student_profiles','subjects','threads','tickets','topics','users','completion_queue','email_verification_tokens','password_reset_tokens','sessions']) AS name
), editable(tab,col) AS (
 VALUES ('payments','refunded'),('checkout_orders','provider_id'),('checkout_orders','batch_id'),
 ('checkout_orders','expires_at'),('checkout_orders','released_at'),('checkout_orders','review_after'),
 ('payment_mail','sent_at'),('payment_mail','retry_at'),('payment_mail','attempts')
), sequences AS (
 SELECT s.oid,t.relname FROM pg_class s JOIN pg_depend d ON d.objid=s.oid
 AND d.classid='pg_class'::regclass AND d.refclassid='pg_class'::regclass AND d.deptype IN ('a','i')
 JOIN pg_class t ON t.oid=d.refobjid
 WHERE s.relkind='S' AND t.relnamespace='public'::regnamespace
), rights AS (
 SELECT current_user='skill_set_runtime' AND current_user=session_user AS expected_login,
 NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls OR rolinherit)
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 AND NOT pg_has_role(current_user,'neon_superuser','MEMBER') AS restricted,
 NOT EXISTS(SELECT FROM pg_namespace WHERE has_schema_privilege(oid,'CREATE') AND nspname NOT LIKE 'pg_temp_%')
 AND NOT has_database_privilege(current_database(),'CREATE') AS no_ddl,
 -- PUBLIC TEMPORARY is the approved Development exception. Report it separately.
 NOT EXISTS (SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a
 WHERE d.datname=current_database() AND a.grantee=r.oid AND a.privilege_type='TEMPORARY') AS no_direct_temp,
 NOT EXISTS(SELECT FROM pg_database WHERE datdba=r.oid)
 AND NOT EXISTS(SELECT FROM pg_namespace WHERE nspowner=r.oid)
 AND NOT EXISTS(SELECT FROM pg_class WHERE relowner=r.oid)
 AND NOT EXISTS(SELECT FROM pg_proc WHERE proowner=r.oid) AS no_ownership
 FROM pg_roles r WHERE rolname=current_user
)
SELECT rights.*,
 has_schema_privilege('public','USAGE') AND NOT EXISTS(
 SELECT FROM required LEFT JOIN objects o ON o.relname=required.name
 WHERE o.oid IS NULL OR NOT has_table_privilege(o.oid,'SELECT') OR (o.relkind<>'v' AND NOT has_table_privilege(o.oid,'INSERT'))) AS app_access,
 NOT EXISTS(SELECT FROM objects WHERE has_table_privilege(oid,'TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')) AS no_destructive,
 NOT EXISTS(SELECT FROM objects WHERE has_table_privilege(oid,'DELETE') IS DISTINCT FROM
 (relname IN ('sessions','completion_queue','email_verification_tokens','password_reset_tokens'))) AS cleanup_only,
 NOT has_table_privilege('public.auth_migrations','SELECT,INSERT,UPDATE,DELETE')
 AND NOT has_any_column_privilege('public.auth_migrations','SELECT,INSERT,UPDATE') AS history_isolated,
 NOT EXISTS(SELECT FROM objects o JOIN pg_attribute a ON a.attrelid=o.oid AND a.attnum>0 AND NOT a.attisdropped
 WHERE has_column_privilege(o.oid,a.attnum,'UPDATE') IS DISTINCT FROM
 (EXISTS(SELECT FROM writable WHERE name=o.relname) OR EXISTS(SELECT FROM editable WHERE tab=o.relname AND col=a.attname))) AS exact_updates,
 NOT EXISTS(SELECT FROM sequences WHERE has_sequence_privilege(oid,'USAGE') IS DISTINCT FROM
 (relname IN (SELECT name FROM required)) OR has_sequence_privilege(oid,'UPDATE')) AS sequence_access,
 NOT EXISTS(SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND
 ((prosecdef AND has_function_privilege(oid,'EXECUTE')) OR
 (proname IN ('teaching','studying','comm_scope') AND NOT has_function_privilege(oid,'EXECUTE')))) AS functions_safe,
 NOT EXISTS(SELECT FROM objects o WHERE o.relname NOT IN (SELECT name FROM required) AND has_table_privilege(oid,'SELECT,INSERT,UPDATE,DELETE')) AS no_extra_tables
 FROM rights;
