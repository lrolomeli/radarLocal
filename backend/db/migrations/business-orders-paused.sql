-- Pausa temporal de pedidos (p. ej. vacaciones). El negocio sigue visible
-- en la plataforma, pero no acepta nuevas órdenes ni add-to-cart.
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS orders_paused BOOLEAN NOT NULL DEFAULT false;
