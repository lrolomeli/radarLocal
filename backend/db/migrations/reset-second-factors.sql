UPDATE public.users
SET totp_secret = NULL,
    totp_enabled = false,
    email_otp_enabled = false;

DELETE FROM public.email_otp_codes;
