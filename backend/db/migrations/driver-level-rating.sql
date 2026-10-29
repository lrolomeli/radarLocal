-- Separa nivel (entregas) y reputación (calificaciones de clientes).
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS level INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rating_sum INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rating_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reputation_penalty_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rating_average NUMERIC(4,2)
  GENERATED ALWAYS AS (
    CASE
      WHEN rating_count > 0 THEN
        GREATEST(
          0,
          LEAST(
            5,
            ROUND((rating_sum::numeric / rating_count) - (0.5 * reputation_penalty_count), 2)
          )
        )
      ELSE NULL
    END
  ) STORED;

UPDATE drivers
SET level = LEAST(GREATEST(COALESCE(reputation_points, 0), 0), 150);

ALTER TABLE drivers DROP COLUMN IF EXISTS reputation_points;
ALTER TABLE drivers DROP COLUMN IF EXISTS reputation_level;

CREATE TABLE IF NOT EXISTS driver_ratings (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  driver_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  customer_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_driver_ratings_driver ON driver_ratings(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_ratings_customer ON driver_ratings(customer_id);

INSERT INTO settings (key, value) VALUES ('driver_max_level', '150')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
