-- Agrupadores de productos por negocio.
-- Un producto pertenece a un solo agrupador; un agrupador tiene muchos productos.

CREATE TABLE IF NOT EXISTS groupings (
  id SERIAL PRIMARY KEY,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  image VARCHAR,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_groupings_business ON groupings(business_id);

ALTER TABLE products ADD COLUMN IF NOT EXISTS grouping_id INTEGER REFERENCES groupings(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_products_grouping ON products(grouping_id);
