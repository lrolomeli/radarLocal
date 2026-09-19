-- Global commission applied on top of the business base price.
-- products.price keeps the business base price; products.public_price is the
-- price shown to customers: ceil(price * (1 + commission_rate / 100)).

INSERT INTO settings (key, value) VALUES ('commission_rate', '5')
ON CONFLICT (key) DO NOTHING;

ALTER TABLE products ADD COLUMN IF NOT EXISTS public_price NUMERIC(10,2);

UPDATE products
SET public_price = CEIL(ROUND(price * (1 + (SELECT COALESCE(NULLIF(value, ''), '5')::numeric FROM settings WHERE key = 'commission_rate') / 100.0), 6))
WHERE public_price IS NULL;
