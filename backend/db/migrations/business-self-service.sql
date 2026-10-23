ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS publication_requested_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMP;

UPDATE businesses
SET published_at = created_at
WHERE active = true AND published_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS businesses_one_pending_request_per_user
  ON businesses (created_by)
  WHERE created_by IS NOT NULL
    AND active = false
    AND publication_requested_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS businesses_publication_pending_idx
  ON businesses (publication_requested_at)
  WHERE active = false AND publication_requested_at IS NOT NULL;
