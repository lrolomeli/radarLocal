-- Elimina el catálogo global de plantillas y la referencia desde productos.
DROP INDEX IF EXISTS idx_products_catalog;
ALTER TABLE products DROP COLUMN IF EXISTS catalog_id;
DROP TABLE IF EXISTS catalog_products;
DELETE FROM schema_migrations WHERE name = 'catalog-seed-v1';
