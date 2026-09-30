-- Agrupadores many-to-many: un producto puede pertenecer a varios agrupadores.
-- Migra la relación uno-a-muchos previa (products.grouping_id) a la tabla intermedia.

CREATE TABLE IF NOT EXISTS grouping_products (
  grouping_id INTEGER NOT NULL REFERENCES groupings(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT now(),
  PRIMARY KEY (grouping_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_grouping_products_product ON grouping_products(product_id);

-- Backfill desde el modelo anterior.
INSERT INTO grouping_products (grouping_id, product_id)
SELECT grouping_id, id FROM products WHERE grouping_id IS NOT NULL
ON CONFLICT DO NOTHING;

DROP INDEX IF EXISTS idx_products_grouping;
ALTER TABLE products DROP COLUMN IF EXISTS grouping_id;
