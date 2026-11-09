-- Tiendas de autoservicio: pickup por defecto y domicilio con Aytencargo opt-in.
-- El canal de entrega propia (`store`) queda como legacy para pedidos históricos.

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS delivery_enabled BOOLEAN NOT NULL DEFAULT false;

-- Toda tienda existente queda disponible para recoger en el local.
UPDATE businesses SET pickup_enabled = true;

-- El domicilio con Aytencargo se activa manualmente desde el panel del negocio.
UPDATE businesses SET delivery_enabled = false WHERE delivery_enabled IS NULL;

-- Retirar el canal de entrega propia de la operación nueva.
UPDATE businesses SET direct_sales_enabled = false;

-- La plataforma deja de cobrar comisión por pedido.
INSERT INTO settings (key, value) VALUES ('platform_fee_rate', '0')
ON CONFLICT (key) DO UPDATE SET value = '0';
