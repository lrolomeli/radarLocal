CREATE TABLE IF NOT EXISTS public.offices (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  address VARCHAR(500) NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  phone VARCHAR(30),
  hours VARCHAR(200),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_offices_active ON public.offices(active);

INSERT INTO public.offices (name, address, latitude, longitude)
SELECT
  'Oficina principal',
  COALESCE((SELECT value FROM public.settings WHERE key = 'office_address'), ''),
  NULLIF((SELECT value FROM public.settings WHERE key = 'office_latitude'), '')::double precision,
  NULLIF((SELECT value FROM public.settings WHERE key = 'office_longitude'), '')::double precision
WHERE EXISTS (
  SELECT 1
  FROM public.settings
  WHERE key IN ('office_address', 'office_latitude', 'office_longitude')
    AND COALESCE(value, '') <> ''
);

DELETE FROM public.settings
WHERE key IN ('office_address', 'office_latitude', 'office_longitude');
