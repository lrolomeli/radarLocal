-- Marca de tiempo de la última alerta de "pedido pendiente sin aceptar" (Telegram)
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS alerted_pending_at TIMESTAMP;
