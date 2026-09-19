-- Customer reputation: points accrue from the product subtotal of delivered
-- orders. Level is floor(points / 100) with no cap; the per-order spending
-- limit is min(1000, 125 + 25 * (1 + 2 + ... + level)).

ALTER TABLE users ADD COLUMN IF NOT EXISTS reputation_points NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reputation_level INTEGER NOT NULL DEFAULT 0;

INSERT INTO settings (key, value) VALUES
  ('reputation_points_per_level', '100'),
  ('reputation_base_limit', '125'),
  ('reputation_limit_step', '25'),
  ('reputation_max_order', '1000')
ON CONFLICT (key) DO NOTHING;
