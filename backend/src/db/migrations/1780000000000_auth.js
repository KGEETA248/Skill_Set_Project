export function up(pgm) {
  pgm.sql(`
SET LOCAL TIME ZONE 'UTC';
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 full_name text NOT NULL CHECK(length(trim(full_name)) BETWEEN 2 AND 120),
 email text NOT NULL UNIQUE CHECK(email=lower(trim(email))),
 password_hash text NOT NULL CHECK(password_hash LIKE '$argon2id$%'),
 role text NOT NULL CHECK(role IN ('ADMIN','FACULTY','STUDENT')),
 status text NOT NULL CHECK(status IN ('PENDING_VERIFICATION','ACTIVE','INACTIVE')),
 verified_at timestamptz,
 must_change_password boolean NOT NULL DEFAULT false,
 session_version integer NOT NULL DEFAULT 1,
 last_login_at timestamptz,
 terms_at timestamptz, privacy_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,role),
 CHECK((status='PENDING_VERIFICATION')=(verified_at IS NULL)),
 CHECK(NOT must_change_password OR role='FACULTY'),
 CHECK(role!='STUDENT' OR (terms_at IS NOT NULL AND privacy_at IS NOT NULL))
);
CREATE TABLE student_profiles (
 user_id uuid PRIMARY KEY, role text NOT NULL DEFAULT 'STUDENT' CHECK(role='STUDENT'),
 student_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(), phone text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(user_id,role) REFERENCES users(id,role)
);
CREATE TABLE faculty_profiles (
 user_id uuid PRIMARY KEY, role text NOT NULL DEFAULT 'FACULTY' CHECK(role='FACULTY'),
 faculty_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(), phone text NOT NULL,
 qualification text NOT NULL, experience integer NOT NULL CHECK(experience>=0),
 specialization text NOT NULL, biography text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(user_id,role) REFERENCES users(id,role)
);
CREATE TABLE sessions(sid varchar PRIMARY KEY,sess json NOT NULL, expire timestamptz NOT NULL);
CREATE INDEX sessions_expire ON sessions(expire);
CREATE INDEX sessions_user ON sessions((sess->>'uid'));
CREATE TABLE audit_logs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_id uuid REFERENCES users(id),
 target_id uuid REFERENCES users(id),event text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
`);
  for (const table of ["email_verification_tokens", "password_reset_tokens"]) {
    pgm.sql(`CREATE TABLE ${table} (
 user_id uuid PRIMARY KEY REFERENCES users(id), digest text NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL
 );`);
  }
}
export const down = false;
