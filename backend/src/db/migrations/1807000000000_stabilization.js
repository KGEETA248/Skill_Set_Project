export function up(pgm) {
  pgm.sql(`
 ALTER TABLE course_coupons ADD COLUMN starts_at timestamptz,
 ADD COLUMN usage_limit integer CHECK (usage_limit>0),
 ADD CONSTRAINT coupon_window CHECK (starts_at IS NULL OR starts_at<expires_at);
 ALTER TABLE checkout_orders ADD COLUMN expires_at timestamptz,
 ADD COLUMN released_at timestamptz, ADD COLUMN review_after timestamptz,
 ADD CONSTRAINT reservation_window CHECK (expires_at IS NULL OR expires_at>created_at);
 CREATE INDEX checkout_due ON checkout_orders(review_after) WHERE released_at IS NULL AND expires_at IS NOT NULL;
 CREATE INDEX coupon_claims ON checkout_orders(course_id,coupon) WHERE coupon<>'';
 CREATE TABLE reconciliation_log(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES checkout_orders,
 actor uuid REFERENCES users, source text NOT NULL, previous text NOT NULL, outcome text NOT NULL,
 current_state text NOT NULL, provider_id text, payment_id text, mode text NOT NULL CHECK(mode IN ('TEST','UNKNOWN')),
 recorded_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX reconciliation_order ON reconciliation_log(order_id,recorded_at DESC);
 CREATE TABLE failed_attempts(payment_id text PRIMARY KEY,order_id uuid NOT NULL REFERENCES checkout_orders,recorded_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX failed_order ON failed_attempts(order_id);
 CREATE TABLE material_access(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES enrollments,
 item_id uuid NOT NULL REFERENCES learning_items,file_id uuid NOT NULL REFERENCES learning_files,
 downloaded boolean NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now());
 CREATE INDEX material_activity ON material_access(item_id,recorded_at);
 `);
}
export const down = false;
