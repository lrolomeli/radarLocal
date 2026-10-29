-- Nivel por puntos acumulados y puntos otorgados por entrega.
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS level_points NUMERIC(12,2) NOT NULL DEFAULT 0;

UPDATE drivers
SET level_points = 20 * level + 2 * level * level
WHERE level_points = 0 AND level > 0;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS driver_points_awarded NUMERIC(8,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS driver_points_finalized BOOLEAN NOT NULL DEFAULT false;

UPDATE drivers SET blocked_until = NULL WHERE blocked_until IS NOT NULL;
