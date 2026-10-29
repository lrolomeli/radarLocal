-- Zona, radio y fórmula de precio configurables por repartidor.
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS service_radius_km NUMERIC(5,2) NOT NULL DEFAULT 0.5;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_base_fee NUMERIC(10,2) NOT NULL DEFAULT 5;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_price_per_km NUMERIC(10,2) NOT NULL DEFAULT 20;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_distance_factor NUMERIC(4,2) NOT NULL DEFAULT 2;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_min_fee NUMERIC(10,2) NOT NULL DEFAULT 10;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS delivery_max_fee NUMERIC(10,2);

INSERT INTO settings (key, value) VALUES ('driver_offer_timeout_minutes', '10')
ON CONFLICT (key) DO NOTHING;
