ALTER TABLE public.users ADD COLUMN IF NOT EXISTS driver_requested BOOLEAN DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS driver_requested_at TIMESTAMP;
