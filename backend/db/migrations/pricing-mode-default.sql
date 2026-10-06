-- El modo de precio al público es siempre 'order_service' (precio base + línea
-- "Servicio"). Se conserva la columna de snapshot histórico, pero los pedidos nuevos
-- quedan por defecto en 'order_service'.
ALTER TABLE orders ALTER COLUMN pricing_mode SET DEFAULT 'order_service';
