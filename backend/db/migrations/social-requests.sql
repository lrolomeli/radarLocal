-- Fase 1: solicitudes de alta asistida del dueño e invitaciones.

CREATE TABLE IF NOT EXISTS business_registration_requests (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  business_name VARCHAR(160) NOT NULL,
  category VARCHAR(40),
  address JSONB NOT NULL DEFAULT '{}'::jsonb,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  neighborhood VARCHAR(80),
  contact_phone VARCHAR(20) NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  source VARCHAR(20) NOT NULL DEFAULT 'form',
  business_id INTEGER REFERENCES businesses(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  assigned_to VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  contacted_at TIMESTAMPTZ,
  activated_business_id INTEGER REFERENCES businesses(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT brr_status_check CHECK (status IN ('new', 'contacted', 'scheduled', 'activated', 'rejected', 'cancelled')),
  CONSTRAINT brr_source_check CHECK (source IN ('form', 'invite', 'community_claim'))
);

CREATE INDEX IF NOT EXISTS idx_brr_status
  ON business_registration_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_brr_user
  ON business_registration_requests (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS invite_tokens (
  id SERIAL PRIMARY KEY,
  token VARCHAR(64) UNIQUE NOT NULL,
  type VARCHAR(20) NOT NULL,
  created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  max_uses INTEGER NOT NULL DEFAULT 1,
  uses INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  prefill JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT invite_tokens_type_check CHECK (type IN ('business', 'explorer'))
);
