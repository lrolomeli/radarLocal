-- Modo de comisión de la plataforma:
--   'platform'    -> comisión de plataforma + envío del repartidor por bloques
--   'driver_risk' -> sin comisión de plataforma; el repartidor suma un % de riesgo al envío
ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_mode TEXT NOT NULL DEFAULT 'platform';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS risk_fee_rate NUMERIC(5,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS risk_fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0;

-- Tarifa del repartidor por bloques de distancia y porcentaje de riesgo.
-- Los repartidores existentes toman estos defaults y pueden editarlos después.
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_block_meters INTEGER NOT NULL DEFAULT 250;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_block_price NUMERIC(10,2) NOT NULL DEFAULT 5;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS risk_fee_pct NUMERIC(5,2) NOT NULL DEFAULT 10;

INSERT INTO settings (key, value) VALUES ('commission_mode', 'platform')
ON CONFLICT (key) DO NOTHING;
