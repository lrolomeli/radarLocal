-- Ajuste de tienda: mostrar u ocultar imágenes en el catálogo público.
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS catalog_images_enabled BOOLEAN NOT NULL DEFAULT true;
