-- Public prices are computed on the fly:
-- ceil(price * (1 + commission_rate / 100)) using the effective commission rate.
-- The stored column was derived data and is no longer needed.
ALTER TABLE products DROP COLUMN IF EXISTS public_price;
