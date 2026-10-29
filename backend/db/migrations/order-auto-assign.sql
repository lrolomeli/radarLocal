ALTER TABLE orders ADD COLUMN IF NOT EXISTS auto_assign BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_orders_auto_assign_pending
  ON orders (created_at)
  WHERE auto_assign = true AND driver_id IS NULL;
