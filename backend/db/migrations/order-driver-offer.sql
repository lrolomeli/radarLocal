-- Solicitud directa de un cliente a un repartidor.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS requested_driver_id VARCHAR REFERENCES users(uid);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS driver_offer_expires_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_orders_requested_driver ON orders(requested_driver_id);
