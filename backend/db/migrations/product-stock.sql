-- Per-product inventory. NULL means unlimited (no stock control); 0 means sold
-- out. order_products.stock_tracked snapshots whether an item's stock was
-- decremented, so it can be restored on cancel/unfulfill even if the product
-- later switches between controlled and unlimited.

ALTER TABLE products ADD COLUMN IF NOT EXISTS stock NUMERIC(10,3);
ALTER TABLE order_products ADD COLUMN IF NOT EXISTS stock_tracked BOOLEAN NOT NULL DEFAULT false;
