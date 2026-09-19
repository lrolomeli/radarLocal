-- Delivery code: generated when the order is created and required by the
-- driver to complete the delivery. Intermediate driver flow timestamps and
-- statuses are added in the same migration so the driver can advance the
-- order step by step.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_code VARCHAR(6);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS at_store_at TIMESTAMP;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS on_the_way_at TIMESTAMP;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMP;

UPDATE orders
SET delivery_code = lpad((floor(random() * 1000000))::int::text, 6, '0')
WHERE delivery_code IS NULL;
