-- Tienda independiente: permiso para entrega propia/pickup y comisión del 5% al negocio.
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS self_fulfillment_status VARCHAR(20) NOT NULL DEFAULT 'disabled',
  ADD COLUMN IF NOT EXISTS self_fulfillment_requested_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS self_fulfillment_approved_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS pickup_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fulfillment_suspended_reason TEXT,
  ADD COLUMN IF NOT EXISTS fulfillment_suspended_at TIMESTAMP;

UPDATE businesses
SET self_fulfillment_status = 'approved',
    self_fulfillment_approved_at = now()
WHERE direct_sales_enabled = true AND self_fulfillment_status = 'disabled';

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS business_commission_rate NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS business_commission_amount NUMERIC(10,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS business_commission_charges (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  amount NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  due_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS business_commission_charges_order_idx
  ON business_commission_charges (order_id)
  WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS business_commission_charges_business_idx
  ON business_commission_charges (business_id, status, due_at);

CREATE TABLE IF NOT EXISTS business_commission_payments (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  method VARCHAR(40) NOT NULL DEFAULT 'cash',
  reference VARCHAR(120),
  note TEXT,
  created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS business_commission_payments_business_idx
  ON business_commission_payments (business_id, created_at DESC);

INSERT INTO settings (key, value) VALUES
  ('business_commission_rate', '5'),
  ('business_commission_grace_days', '7'),
  ('business_commission_auto_suspend', '1')
ON CONFLICT (key) DO NOTHING;
