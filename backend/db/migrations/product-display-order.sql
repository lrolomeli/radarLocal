-- Manual product order per business (global list shown in the storefront)
ALTER TABLE products ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

-- Backfill deterministically using the previous visual order (featured first, then name)
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY business_id ORDER BY is_featured DESC, name, id) - 1 AS rn
  FROM products
)
UPDATE products p
SET display_order = r.rn
FROM ranked r
WHERE p.id = r.id;

CREATE INDEX IF NOT EXISTS idx_products_business_order ON products(business_id, display_order, id);
