-- Comisión unificada al cumplidor (repartidor o negocio).
-- Fase 0: tasa 0%. El cliente paga productos + servicio + comisión de Aytencargo.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS service_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS platform_fee_rate NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS platform_fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fulfiller_type VARCHAR(20),
  ADD COLUMN IF NOT EXISTS fulfiller_id VARCHAR(255);

UPDATE orders
SET service_amount = COALESCE(delivery_fee, 0),
    platform_fee_rate = commission_rate,
    platform_fee_amount = COALESCE(commission_amount, 0),
    fulfiller_type = CASE
      WHEN COALESCE(fulfillment_channel, 'aytencargo') = 'aytencargo' THEN 'driver'
      ELSE 'business'
    END,
    fulfiller_id = CASE
      WHEN COALESCE(fulfillment_channel, 'aytencargo') = 'aytencargo' THEN driver_id
      ELSE business_id::text
    END
WHERE service_amount = 0
  AND platform_fee_amount = 0
  AND fulfiller_type IS NULL;

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS commission_blocked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS commission_blocked_at TIMESTAMP;

ALTER TABLE drivers
  ADD COLUMN IF NOT EXISTS commission_blocked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS commission_blocked_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS platform_fee_charges (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  fulfiller_type VARCHAR(20) NOT NULL,
  fulfiller_id VARCHAR(255) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  period VARCHAR(7) NOT NULL,
  due_at TIMESTAMP NOT NULL,
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now(),
  CONSTRAINT platform_fee_charges_type_check CHECK (fulfiller_type IN ('driver', 'business')),
  CONSTRAINT platform_fee_charges_status_check CHECK (status IN ('pending', 'paid', 'cancelled'))
);

CREATE UNIQUE INDEX IF NOT EXISTS platform_fee_charges_order_idx
  ON platform_fee_charges (order_id)
  WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS platform_fee_charges_fulfiller_idx
  ON platform_fee_charges (fulfiller_type, fulfiller_id, status, due_at);

CREATE TABLE IF NOT EXISTS platform_fee_payments (
  id SERIAL PRIMARY KEY,
  fulfiller_type VARCHAR(20) NOT NULL,
  fulfiller_id VARCHAR(255) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  method VARCHAR(40) NOT NULL DEFAULT 'cash',
  reference VARCHAR(120),
  note TEXT,
  created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT now(),
  CONSTRAINT platform_fee_payments_type_check CHECK (fulfiller_type IN ('driver', 'business'))
);

CREATE INDEX IF NOT EXISTS platform_fee_payments_fulfiller_idx
  ON platform_fee_payments (fulfiller_type, fulfiller_id, created_at DESC);

-- Migrar cargos y pagos históricos de la comisión de negocios, si existen.
INSERT INTO platform_fee_charges
  (order_id, fulfiller_type, fulfiller_id, amount, status, period, due_at, paid_at, created_at, updated_at)
SELECT order_id, 'business', business_id::text, amount, status,
       to_char(COALESCE(created_at, now()), 'YYYY-MM'), due_at, NULL, created_at, updated_at
FROM business_commission_charges
ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO NOTHING;

INSERT INTO platform_fee_payments
  (fulfiller_type, fulfiller_id, amount, method, reference, note, created_by, created_at)
SELECT 'business', business_id::text, amount, method, reference, note, created_by, created_at
FROM business_commission_payments;

INSERT INTO settings (key, value) VALUES
  ('platform_fee_rate', '5'),
  ('platform_fee_grace_days', '7'),
  ('platform_fee_auto_suspend', '1')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
