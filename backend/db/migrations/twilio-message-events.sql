CREATE TABLE IF NOT EXISTS twilio_message_events (
  id SERIAL PRIMARY KEY,
  event_id VARCHAR(64) UNIQUE,
  event_type VARCHAR(120),
  message_status VARCHAR(20),
  channel VARCHAR(20),
  verification_sid VARCHAR(64),
  attempt_sid VARCHAR(64),
  service_sid VARCHAR(64),
  account_sid VARCHAR(64),
  to_phone VARCHAR(20),
  mcc VARCHAR(10),
  mnc VARCHAR(10),
  number_segments INTEGER,
  has_fallback BOOLEAN,
  is_fallback BOOLEAN,
  occurred_at TIMESTAMP,
  raw JSONB,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_twilio_events_to ON twilio_message_events(to_phone);
CREATE INDEX IF NOT EXISTS idx_twilio_events_status ON twilio_message_events(message_status);
