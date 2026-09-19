-- Driver reputation: 1 point = 1 level, capped at 11. +1 per delivered order,
-- -1 per rejected order. Rejecting while at level 0 blocks the driver from
-- seeing orders for driver_block_days.
-- order.commission_amount is the Aytencargo margin snapshot of the order:
-- sum((public_price - price) * quantity).

ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reputation_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reputation_level INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS blocked_until TIMESTAMP;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_amount NUMERIC(10,2) NOT NULL DEFAULT 0;

INSERT INTO settings (key, value) VALUES
  ('driver_commission_share', '50'),
  ('driver_block_days', '2'),
  ('driver_max_level', '11')
ON CONFLICT (key) DO NOTHING;
