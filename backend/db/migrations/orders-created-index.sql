-- Orden estable y eficiente para el listado paginado del super admin.
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC, id DESC);
