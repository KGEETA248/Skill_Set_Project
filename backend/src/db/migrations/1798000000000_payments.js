export function up(pgm) {
  pgm.sql(`
CREATE TABLE course_coupons(
 course_id uuid REFERENCES courses(id), code text CHECK(code ~ '^[A-Z0-9_-]{1,32}$'),
 paise bigint NOT NULL CHECK(paise>0), expires_at timestamptz NOT NULL,
 active boolean NOT NULL DEFAULT true, PRIMARY KEY(course_id,code));
CREATE TABLE checkout_orders(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id text UNIQUE,
 user_id uuid NOT NULL REFERENCES student_profiles(user_id),course_id uuid NOT NULL REFERENCES courses(id),
 batch_id uuid NOT NULL, FOREIGN KEY(course_id,batch_id) REFERENCES batches(course_id,id),
 title text NOT NULL, access_days int NOT NULL CHECK(access_days>0),
 currency text NOT NULL CHECK(currency='INR'),fee bigint NOT NULL,discount bigint NOT NULL,
 coupon text NOT NULL, saving bigint NOT NULL, amount bigint NOT NULL CHECK(amount=fee-discount-saving AND amount>=100),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,course_id));
CREATE INDEX reserved_seats ON checkout_orders(batch_id);
CREATE TABLE payments(
 order_id uuid PRIMARY KEY REFERENCES checkout_orders(id),payment_id text UNIQUE NOT NULL,
 confirmed_at timestamptz NOT NULL DEFAULT now(),refunded bigint NOT NULL DEFAULT 0 CHECK(refunded>=0));
CREATE TABLE enrollments(
 order_id uuid PRIMARY KEY REFERENCES payments(order_id), valid_until timestamptz NOT NULL);
CREATE TABLE payment_documents(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES payments(order_id),
 kind text CHECK(kind IN ('invoice','receipt')), UNIQUE(order_id,kind));
CREATE TABLE payment_events(
 event_id text PRIMARY KEY, kind text NOT NULL, order_id uuid NOT NULL REFERENCES checkout_orders(id),
 payment_id text NOT NULL, refund_id text, refunded bigint NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE payment_mail(
 order_id uuid PRIMARY KEY REFERENCES payments(order_id),sent_at timestamptz,
 retry_at timestamptz NOT NULL DEFAULT now(), attempts int NOT NULL DEFAULT 0);
`);
}
export const down = false;
