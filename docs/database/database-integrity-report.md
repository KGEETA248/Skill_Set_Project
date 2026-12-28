# Development integrity · 24 December 2026

Confirmed non-default Development through Neon branch and endpoint metadata and a normalized host fingerprint match before read-only SQL. No personal rows exported. Before migration, public contained 65 tables including auth_migrations, two views, 65 primary keys, 136 foreign keys, 33 unique constraints, 115 checks, 150 indexes and 127 nullable columns among 547 visible columns. No invalid constraints reported. Runtime had SELECT across objects plus schema CREATE and TRUNCATE on at least one table. Restrict privileges before production. History table is auth_migrations, not the initially queried pgmigrations (42P01, recovered using a savepoint).

Each query below returned zero matching groups or rows before migration. They are targeted checks, not a proof of data correctness. Foreign keys cover additional orphan paths. Check exam grade JSON manually against the published paper and regrade trail.

```sql
-- enroll
select user_id,course_id from enrollments e join checkout_orders o on o.id=e.order_id group by 1,2 having count(*)>1;
-- allocation
select order_id from student_batch_changes group by 1 having max(revision)<>count(*);
-- capacity
select b.id from batches b left join checkout_orders o on b.id=o.batch_id group by b.id having count(o.id)>b.capacity;
-- refs
select payment_id from payments group by 1 having count(*)>1;
-- orphans
select 1 from enrollments e left join payments p using(order_id) where p.order_id is null;
-- academic
select 1 from checkout_orders o join batches b on b.id=o.batch_id where b.course_id<>o.course_id;
-- faculty
select 1 from faculty_assignments f left join subjects s on s.id=f.subject_id left join batches b on b.id=f.batch_id join users u on u.id=f.faculty_id where f.ended_at is null and (s.course_id<>f.course_id or b.course_id<>f.course_id or u.role<>'FACULTY');
-- lecture
select order_id,item_id,file_id from lecture_progress group by 1,2,3 having count(*)>1;
-- library
select student_id,file_id from library_progress group by 1,2 having count(*)>1;
-- work
select order_id,assignment_id,version from assignment_work group by 1,2,3 having count(*)>1;
-- exam
select exam,enrollment,num from exam_attempts group by 1,2,3 having count(*)>1;
-- marks
select 1 from assignment_evaluations where marks<0 or marks>maximum;
-- messages
select sender,request_id from posts where request_id is not null group by 1,2 having count(*)>1;
-- notifications
select recipient,job from notices group by 1,2 having count(*)>1;
-- certificates
select enrollment from certificates where status='VALID' group by 1 having count(*)>1;
```

11 entries through 1806000000000_certificates before. Authorized migration 1807000000000_stabilization ran alone in one transaction with STABILIZE_ONLY=yes and the existing fingerprint guard. 12 entries afterwards. 70 objects readable, 158 indexes, audit insert allowed, one payment and one enrollment. No existing unpaid orders before migration. Post-migration public schema had 68 base tables and 142 validated foreign keys. Runtime can INSERT and TRUNCATE on all 68, with public CREATE. The latest batch revision agreed with checkout seats. Both released result totals were within configured bounds. No missing enrollments on payments, pending unpaid orders, inactive current instructors, fee/refund arithmetic exceptions or assignment subject-course conflicts found. No backfill or repair. Added nullable checkout expiry, release and review times, coupon start and limit, reconciliation_log, failed_attempts and material_access. Existing paid reservations stay counted. State derives from capture, enrollment, refund and release evidence. No historical zero inferred.

## 25 December · Phase 13.1 baseline

Confirmed the non-default Neon Development endpoint again by SHA-256 comparison with Neon metadata. Aggregate inspection used a read-only transaction. No changes to records. PostgreSQL 18.7 has 12 recorded migrations through stabilization and zero unvalidated public foreign keys. Repeated the 15 queries above with released rows excluded from capacity. Added counts for missing enrollment on payments, inconsistent fees or refunds and released exam totals outside configured bounds. All 18 returned zero anomalies.

|Check|Existing pooled identity|Required restricted identity|
|---|---|---|
|Role attributes|LOGIN, INHERIT, CREATEDB, CREATEROLE, REPLICATION, BYPASSRLS, no direct SUPERUSER|LOGIN only, NOINHERIT|
|Membership|One direct role, effective neon_superuser|None|
|Ownership|Database, 68 tables including migration history, two views, 12 sequences|No objects|
|Schema|public owned by pg_database_owner. Login can CREATE and use it|USAGE only|
|Database|CONNECT, CREATE, TEMPORARY|CONNECT only|
|TRUNCATE|68 of 68 base tables|Zero|
|Sequences|12 usable|11 application sequences, USAGE only|
|Functions|Three helper and two trigger functions, all invoker rights|No elevated functions|
|History|Owner privileges|No migration table access, append-only audit and payment events|

PUBLIC grants database CONNECT and TEMPORARY, public schema USAGE, and EXECUTE for five public functions. No PUBLIC table or sequence grants detected. Explicit default ACLs for a different creator benefit neon_superuser, including TRUNCATE on future tables. The current owner has no explicit default ACL entries. Do not transfer membership. The direct owner and pooled identity matched. No privilege was demonstrated by modifying data. The user approved creating the role and scoped grants, leaving PUBLIC unchanged. The TEMPORARY exception below supersedes the original CONNECT-only target.

### After applying grants

The owner executed CREATE ROLE with a null password and explicit grants inside one transaction. Before commit and in a separate read-only transaction afterwards, role-specific catalog queries confirmed zero owned tables, zero of 68 base tables truncatable and 11 of 12 sequences usable. No database, schema or function ownership, no permanent DDL, no role memberships, no neon_superuser membership, no INHERIT, CREATEDB, CREATEROLE, REPLICATION, SUPERUSER or BYPASSRLS. Login capability and CONNECT are present. PUBLIC still grants session-local TEMPORARY as authorized. Direct temporary grants are absent. The new role has no access to auth_migrations. Migration schema CREATE and history INSERT remain available to the direct owner. No migration ran.

All 68 base-table counts matched before and after. All 18 anomaly counts remained zero after commit. No business records edited. Privilege inspection used the named role in PostgreSQL catalog functions. The owner cannot SET ROLE into this login. On 28 December 2026 the restricted pooled session passed the permission contract with 68 base tables and zero truncatable. The approved temporary-table exception remains active.

## Recovery

Compare history and schema before retry. Never rerun a completed migration. On application failure stop new writes and workers, preserve logs and take a protected snapshot. A prior binary cannot account for released rows. Confirm none exist before reverting application code, retain additive objects and use a reviewed forward repair. If discrepancies occur, isolate affected orders, compare signed provider evidence, enrollment and capacity, assess entitlement impact, request approval before repair and rerun the aggregate checks. No deletion or down migration.
