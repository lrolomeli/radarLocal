-- Delivery fee is charged per distance block: ceil(distance_m / meters) * price.
-- Both the block size (meters) and its price are configurable by the super admin.
INSERT INTO settings (key, value) VALUES
  ('delivery_block_meters', '100'),
  ('delivery_block_price', '4')
ON CONFLICT (key) DO NOTHING;
