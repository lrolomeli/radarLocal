-- Mercado v1: bitácora pública de compras de usuarios.
-- Sin catálogo de productos, sin código de barras y sin link al producto del negocio.

CREATE TABLE IF NOT EXISTS market_purchases (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_name VARCHAR(160) NOT NULL,
  product_key VARCHAR(160) NOT NULL,
  category VARCHAR(60),
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'MXN',
  quantity NUMERIC(10,3) CHECK (quantity IS NULL OR quantity > 0),
  unit VARCHAR(20),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT NOT NULL DEFAULT '',
  photo_url VARCHAR(500),
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  checkin_distance_m INTEGER,
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT market_purchases_status_check
    CHECK (status IN ('active', 'hidden', 'flagged'))
);

CREATE INDEX IF NOT EXISTS idx_market_purchases_user
  ON market_purchases (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_market_purchases_business
  ON market_purchases (business_id, purchased_at DESC);

CREATE INDEX IF NOT EXISTS idx_market_purchases_product
  ON market_purchases (product_key);

CREATE INDEX IF NOT EXISTS idx_market_purchases_feed
  ON market_purchases (status, created_at DESC);

CREATE TABLE IF NOT EXISTS market_purchase_reports (
  id SERIAL PRIMARY KEY,
  purchase_id INTEGER NOT NULL REFERENCES market_purchases(id) ON DELETE CASCADE,
  reporter_user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT market_purchase_reports_status_check
    CHECK (status IN ('open', 'reviewed', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_market_purchase_reports_status
  ON market_purchase_reports (status, created_at DESC);
