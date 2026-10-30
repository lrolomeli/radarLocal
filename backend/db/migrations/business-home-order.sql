-- Orden y visibilidad manual de negocios en el home.
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS home_hidden BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS home_position INTEGER NOT NULL DEFAULT 0;

WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) - 1 AS position
  FROM businesses
)
UPDATE businesses b
SET home_position = ordered.position
FROM ordered
WHERE b.id = ordered.id;

CREATE INDEX IF NOT EXISTS idx_businesses_home_order
  ON businesses (active, home_hidden, home_position, id);
