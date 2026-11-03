-- Activa la comisión de Aytencargo al 5% y fija la comisión de los repartidores en 5%.
INSERT INTO settings (key, value) VALUES ('platform_fee_rate', '5')
ON CONFLICT (key) DO UPDATE SET value = '5';

ALTER TABLE drivers ALTER COLUMN risk_fee_pct SET DEFAULT 5;
UPDATE drivers SET risk_fee_pct = 5;
