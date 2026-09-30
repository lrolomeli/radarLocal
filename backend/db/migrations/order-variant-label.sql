-- Etiqueta descriptiva de variante por línea de pedido
-- (ej. "Tamaño: Grande · Color: Azul").

ALTER TABLE order_products ADD COLUMN IF NOT EXISTS variant_label TEXT;
