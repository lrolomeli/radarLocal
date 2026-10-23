ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS direct_sales_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS direct_delivery_mode VARCHAR(20) NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS direct_delivery_fixed_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS direct_delivery_block_meters INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS direct_delivery_block_price NUMERIC(10,2) NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS direct_delivery_max_distance_km NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS direct_delivery_time_estimate VARCHAR(120);
