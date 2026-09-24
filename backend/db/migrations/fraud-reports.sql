-- Fraud reports: a driver at the customer's door reports fraud with evidence.
-- The order is marked unfulfilled (stock is NOT restored) and the product must
-- be returned to Aytencargo offices. Only when the driver completes the return
-- (entering the order's delivery_code, provided at the office) the customer gets
-- a negative reputation point (suspension) and the driver is paid + gets a point.
-- The negative point is definitive and irrevocable. If the return times out, the
-- driver is penalized instead.

CREATE TABLE IF NOT EXISTS fraud_reports (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  driver_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  customer_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  evidence_urls JSONB NOT NULL DEFAULT '[]',
  status VARCHAR NOT NULL DEFAULT 'pending_return',
  driver_payout NUMERIC(12,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS fraud_reports_customer_idx ON fraud_reports (customer_id);
CREATE INDEX IF NOT EXISTS fraud_reports_driver_idx ON fraud_reports (driver_id);

ALTER TABLE users ADD COLUMN IF NOT EXISTS reputation_negative_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_permanent BOOLEAN NOT NULL DEFAULT false;

INSERT INTO settings (key, value) VALUES ('driver_return_timeout_days', '3')
ON CONFLICT (key) DO NOTHING;
