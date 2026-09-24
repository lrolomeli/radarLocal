-- Customer reputation level curve: cumulative thresholds grow geometrically.
-- To reach level n you need base * growth^(n-1) points (default 25 * 2^(n-1)):
-- level 1 at 25, level 2 at 50, level 3 at 100, level 4 at 200, level 5 at 400...
-- Replaces the old flat reputation_points_per_level (100).
-- users.reputation_level is derived on read; no backfill required.

INSERT INTO settings (key, value) VALUES
  ('reputation_base_points', '25'),
  ('reputation_points_growth', '2')
ON CONFLICT (key) DO NOTHING;

DELETE FROM settings WHERE key = 'reputation_points_per_level';
