-- Default operativo: sin comisión de plataforma para el cliente ni cargo al negocio.
-- El repartidor cotiza su envío y suma su porcentaje de riesgo.
ALTER TABLE orders ALTER COLUMN commission_mode SET DEFAULT 'driver_risk';

INSERT INTO settings (key, value) VALUES ('commission_mode', 'driver_risk')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

INSERT INTO settings (key, value) VALUES ('business_commission_rate', '0')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
