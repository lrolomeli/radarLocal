-- Fase 1: pines comunitarios, confirmaciones, XP de explorador y reportes.

CREATE TABLE IF NOT EXISTS place_confirmations (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT place_confirmations_unique UNIQUE (business_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_place_confirmations_business
  ON place_confirmations (business_id);

CREATE TABLE IF NOT EXISTS explorer_events (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  event_key VARCHAR(160) NOT NULL,
  event_type VARCHAR(40) NOT NULL,
  points INTEGER NOT NULL,
  ref_type VARCHAR(30),
  ref_id VARCHAR(60),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT explorer_events_unique UNIQUE (user_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_explorer_events_user_day
  ON explorer_events (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS explorer_badges (
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  badge_key VARCHAR(60) NOT NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_key)
);

CREATE TABLE IF NOT EXISTS place_reports (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  reporter_user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT place_reports_status_check CHECK (status IN ('open', 'reviewed', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_place_reports_status
  ON place_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS review_reports (
  id SERIAL PRIMARY KEY,
  review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reporter_user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT review_reports_status_check CHECK (status IN ('open', 'reviewed', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_review_reports_status
  ON review_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS post_reports (
  id SERIAL PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reporter_user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT post_reports_status_check CHECK (status IN ('open', 'reviewed', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_post_reports_status
  ON post_reports (status, created_at DESC);
