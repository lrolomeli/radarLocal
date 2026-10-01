-- Pricing mode: 'per_product' inflates each product's public price; 'order_service'
-- shows products at base price and adds a single ceiling-rounded "Servicio" line over
-- the order subtotal. Snapshotted per order so switching modes never rewrites history.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pricing_mode TEXT NOT NULL DEFAULT 'per_product';

-- Reputation basis snapshot: in 'per_product' it is the public subtotal; in
-- 'order_service' it is the order total (base + service + delivery). Existing rows
-- fall back to the historical subtotal basis.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reputation_amount NUMERIC(12,2);
UPDATE orders SET reputation_amount = subtotal WHERE reputation_amount IS NULL;
