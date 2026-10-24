-- Páginas del menú del negocio (imágenes ordenables).
CREATE TABLE IF NOT EXISTS business_menu_images (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  image VARCHAR NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_menu_images_business
  ON business_menu_images(business_id, position, id);
