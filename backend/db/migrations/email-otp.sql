ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_otp_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.users
  ALTER COLUMN totp_enabled SET DEFAULT false;

CREATE TABLE IF NOT EXISTS public.email_otp_codes (
  id SERIAL PRIMARY KEY,
  uid VARCHAR REFERENCES public.users(uid) ON DELETE CASCADE,
  purpose VARCHAR(20) NOT NULL,
  code_hash VARCHAR(128) NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0,
  used BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  expires_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_otp_uid_purpose
  ON public.email_otp_codes(uid, purpose, used);
