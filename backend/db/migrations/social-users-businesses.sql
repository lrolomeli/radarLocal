-- Fase 1: base social no destructiva.
-- Perfiles de explorador, atributos sociales del negocio y geolocalización.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS explorer_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS explorer_rank VARCHAR(20) NOT NULL DEFAULT 'novato',
  ADD COLUMN IF NOT EXISTS trust_score INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS strikes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avatar VARCHAR,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(80),
  ADD COLUMN IF NOT EXISTS public_profile BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_explorer_rank_check'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_explorer_rank_check
      CHECK (explorer_rank IN ('novato', 'explorador', 'gallo', 'viejito_sabio'));
  END IF;
END $$;

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS profile_status VARCHAR(24) NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS geohash VARCHAR(12),
  ADD COLUMN IF NOT EXISTS place_key VARCHAR(255),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(80),
  ADD COLUMN IF NOT EXISTS fulfillment_mode VARCHAR(20) NOT NULL DEFAULT 'pickup',
  ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_min_order NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_notes TEXT,
  ADD COLUMN IF NOT EXISTS address_public BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS recommendations_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'businesses_profile_status_check'
      AND conrelid = 'businesses'::regclass
  ) THEN
    ALTER TABLE businesses
      ADD CONSTRAINT businesses_profile_status_check
      CHECK (profile_status IN ('pending_confirmation', 'community', 'active', 'hidden', 'rejected'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'businesses_source_check'
      AND conrelid = 'businesses'::regclass
  ) THEN
    ALTER TABLE businesses
      ADD CONSTRAINT businesses_source_check
      CHECK (source IN ('community', 'owner', 'invite', 'admin'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'businesses_fulfillment_mode_check'
      AND conrelid = 'businesses'::regclass
  ) THEN
    ALTER TABLE businesses
      ADD CONSTRAINT businesses_fulfillment_mode_check
      CHECK (fulfillment_mode IN ('pickup', 'delivery', 'both', 'menu_only'));
  END IF;
END $$;

-- Backfill de coordenadas desde address JSONB (solo valores numéricos válidos).
UPDATE businesses
SET latitude = CASE
      WHEN (address->>'latitude') ~ '^-?[0-9]+([.][0-9]+)?$' THEN (address->>'latitude')::numeric
      ELSE latitude
    END,
    longitude = CASE
      WHEN (address->>'longitude') ~ '^-?[0-9]+([.][0-9]+)?$' THEN (address->>'longitude')::numeric
      ELSE longitude
    END
WHERE latitude IS NULL
  AND address IS NOT NULL
  AND address ? 'latitude'
  AND address ? 'longitude';

-- Backfill del modo de venta desde los flags previos.
UPDATE businesses
SET fulfillment_mode = CASE
      WHEN delivery_enabled AND pickup_enabled THEN 'both'
      WHEN delivery_enabled THEN 'delivery'
      WHEN pickup_enabled THEN 'pickup'
      ELSE 'menu_only'
    END;

-- Los negocios activos existentes se consideran verificados.
UPDATE businesses SET verified = true WHERE active = true;

CREATE INDEX IF NOT EXISTS idx_businesses_geo
  ON businesses (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_businesses_place_key
  ON businesses (place_key)
  WHERE place_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_businesses_profile_status
  ON businesses (profile_status);

CREATE INDEX IF NOT EXISTS idx_businesses_neighborhood
  ON businesses (neighborhood);

CREATE INDEX IF NOT EXISTS idx_users_explorer_rank
  ON users (explorer_rank);
