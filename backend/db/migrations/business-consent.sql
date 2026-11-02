-- Consentimiento y reclamo de perfiles de negocios.
-- Separa la autorización legal del negocio (consent_status) de la vinculación
-- operativa a una cuenta (business_members).

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS consent_status VARCHAR(20) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS consent_source VARCHAR(20),
  ADD COLUMN IF NOT EXISTS consent_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consent_approved_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL;

ALTER TABLE businesses DROP CONSTRAINT IF EXISTS businesses_consent_status_check;
ALTER TABLE businesses
  ADD CONSTRAINT businesses_consent_status_check
  CHECK (consent_status IN ('unverified', 'pending', 'approved'));

ALTER TABLE businesses DROP CONSTRAINT IF EXISTS businesses_consent_source_check;
ALTER TABLE businesses
  ADD CONSTRAINT businesses_consent_source_check
  CHECK (consent_source IS NULL OR consent_source IN ('self_registration', 'claim', 'offline'));

CREATE INDEX IF NOT EXISTS businesses_consent_status_idx
  ON businesses (consent_status);

-- Evidencia de aceptación de documentos legales.
CREATE TABLE IF NOT EXISTS legal_acceptances (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  document VARCHAR(30) NOT NULL,
  version VARCHAR(20) NOT NULL,
  context VARCHAR(30) NOT NULL,
  subject_type VARCHAR(30),
  subject_id VARCHAR(64),
  ip VARCHAR(45),
  user_agent TEXT,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT legal_acceptances_document_check
    CHECK (document IN ('client_terms', 'driver_terms', 'business_terms', 'privacy')),
  CONSTRAINT legal_acceptances_context_check
    CHECK (context IN ('register', 'driver_request', 'business_create', 'business_claim'))
);

CREATE INDEX IF NOT EXISTS legal_acceptances_user_idx
  ON legal_acceptances (user_id, document, accepted_at DESC);
CREATE INDEX IF NOT EXISTS legal_acceptances_subject_idx
  ON legal_acceptances (subject_type, subject_id);

-- Reclamos de perfiles ya cargados por el super admin.
CREATE TABLE IF NOT EXISTS business_claims (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  claimant_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(200),
  relationship VARCHAR(40) NOT NULL DEFAULT 'owner',
  message TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  acceptance_id INTEGER REFERENCES legal_acceptances(id) ON DELETE SET NULL,
  reviewed_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT business_claims_status_check
    CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT business_claims_relationship_check
    CHECK (relationship IN ('owner', 'manager', 'representative', 'other'))
);

CREATE UNIQUE INDEX IF NOT EXISTS business_claims_one_pending_per_business
  ON business_claims (business_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS business_claims_status_idx
  ON business_claims (status, created_at DESC);
CREATE INDEX IF NOT EXISTS business_claims_phone_idx
  ON business_claims (phone);

-- Backfill: los negocios que ya tienen un miembro fueron dados de alta por su
-- dueño y se consideran autorizados. Los creados solo por el super admin
-- permanecen "unverified" hasta que alguien los reclame.
UPDATE businesses b
SET consent_status = 'approved',
    consent_source = 'self_registration',
    consent_approved_at = COALESCE(b.published_at, b.created_at)
WHERE b.consent_status = 'unverified'
  AND EXISTS (
    SELECT 1 FROM business_members m WHERE m.business_id = b.id
  );
