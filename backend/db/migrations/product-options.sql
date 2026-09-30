-- Atributos/variantes descriptivos de producto.
-- Cada producto puede tener N tipos de opción (ej. "Tamaño", "Color")
-- y cada tipo N valores (ej. "S", "M", "L"). No alteran precio ni stock.

CREATE TABLE IF NOT EXISTS product_option_types (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_option_types_product ON product_option_types(product_id);

CREATE TABLE IF NOT EXISTS product_option_values (
  id SERIAL PRIMARY KEY,
  option_type_id INTEGER NOT NULL REFERENCES product_option_types(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_option_values_type ON product_option_values(option_type_id);
