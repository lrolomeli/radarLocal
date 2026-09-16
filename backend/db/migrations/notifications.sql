-- Notification audit log (email / WhatsApp dispatches per order event)
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  channel VARCHAR(20) NOT NULL,
  event VARCHAR(40) NOT NULL,
  recipient VARCHAR(320),
  recipient_role VARCHAR(20),
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  subject VARCHAR(255),
  body TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_order ON notifications(order_id);
CREATE INDEX IF NOT EXISTS idx_notifications_event ON notifications(event);
