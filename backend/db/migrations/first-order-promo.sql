-- Promo primera compra: todo usuario que se registre con la promo activa recibe,
-- en su primer pedido entregado, envío y comisión de servicio gratis. El repartidor
-- cobra normal (Aytencargo subsidia). Se conservan delivery_fee/commission_amount
-- como valores de lista y se guarda el descuento concedido al cliente.

ALTER TABLE users ADD COLUMN IF NOT EXISTS first_order_promo_available BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_kind VARCHAR;

INSERT INTO settings (key, value) VALUES ('first_order_promo_enabled', 'false')
ON CONFLICT (key) DO NOTHING;
