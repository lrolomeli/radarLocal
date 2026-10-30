-- Buzón de sugerencias: cualquier persona puede enviar un mensaje desde la
-- landing o la página /nosotros. Si hay sesión se vincula la cuenta; si no,
-- el nombre y el contacto son opcionales. El super admin solo las consulta.

CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  name VARCHAR(120),
  contact VARCHAR(200),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS suggestions_created_at_idx ON suggestions (created_at DESC);
