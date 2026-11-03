-- Free-text order requests: customers ask any business (with or without a
-- catalog) for something; the business/super admin resolves it manually.
CREATE SEQUENCE IF NOT EXISTS order_request_number_seq START 1;

CREATE TABLE IF NOT EXISTS order_requests (
  id SERIAL PRIMARY KEY,
  request_number VARCHAR(20) UNIQUE NOT NULL,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  contact_phone VARCHAR(20),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'attended', 'cancelled')),
  internal_note TEXT,
  handled_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  handled_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_requests_business
  ON order_requests(business_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_requests_user
  ON order_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_requests_status
  ON order_requests(status);

-- Link notification audit rows to the request that triggered them.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS order_request_id INTEGER
  REFERENCES order_requests(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_order_request
  ON notifications(order_request_id);
