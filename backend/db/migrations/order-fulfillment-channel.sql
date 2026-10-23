-- Canal de cumplimiento del pedido: 'aytencargo' (repartidor de la plataforma) o
-- 'store' (la tienda gestiona la entrega fuera de Aytencargo).
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS fulfillment_channel VARCHAR(20) NOT NULL DEFAULT 'aytencargo',
  ADD COLUMN IF NOT EXISTS commission_rate NUMERIC(5,2);

CREATE INDEX IF NOT EXISTS idx_orders_fulfillment_channel
  ON orders (fulfillment_channel);
