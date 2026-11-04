-- Chat interno por pedido y por solicitud de pedido libre.
CREATE TABLE IF NOT EXISTS chat_threads (
  id SERIAL PRIMARY KEY,
  thread_type VARCHAR(20) NOT NULL
    CHECK (thread_type IN ('order', 'order_request')),
  reference_id INTEGER NOT NULL,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now(),
  UNIQUE (thread_type, reference_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_threads_business
  ON chat_threads(business_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_threads_customer
  ON chat_threads(customer_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  sender_uid VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  sender_role VARCHAR(20) NOT NULL
    CHECK (sender_role IN ('customer', 'business', 'super')),
  body TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_thread
  ON chat_messages(thread_id, created_at, id);

CREATE TABLE IF NOT EXISTS chat_reads (
  thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  last_read_at TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, user_id)
);

-- Backfill: cada solicitud de texto existente abre su hilo con el mensaje original.
INSERT INTO chat_threads
  (thread_type, reference_id, business_id, customer_id, created_at, updated_at)
SELECT 'order_request', r.id, r.business_id, r.user_id, r.created_at, r.created_at
FROM order_requests r
ON CONFLICT (thread_type, reference_id) DO NOTHING;

INSERT INTO chat_messages (thread_id, sender_uid, sender_role, body, created_at)
SELECT t.id, r.user_id, 'customer', r.message, r.created_at
FROM chat_threads t
JOIN order_requests r ON r.id = t.reference_id
WHERE t.thread_type = 'order_request'
  AND NOT EXISTS (
    SELECT 1 FROM chat_messages m WHERE m.thread_id = t.id
  );
