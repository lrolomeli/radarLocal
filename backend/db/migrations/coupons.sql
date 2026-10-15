-- Cupones de envío gratis: el super admin crea cupones (código manual) y los
-- usuarios los canjean en /cupones. El canje crea un crédito (redemption) que se
-- aplica a un pedido (uno por pedido). El cupón puede ser global o de un negocio.

CREATE TABLE IF NOT EXISTS coupons (
  id SERIAL PRIMARY KEY,
  code VARCHAR UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id SERIAL PRIMARY KEY,
  coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  status VARCHAR NOT NULL DEFAULT 'available',
  redeemed_at TIMESTAMP DEFAULT now(),
  used_at TIMESTAMP,
  UNIQUE (coupon_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions(user_id);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_order ON coupon_redemptions(order_id);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_redemption_id INTEGER
  REFERENCES coupon_redemptions(id) ON DELETE SET NULL;
