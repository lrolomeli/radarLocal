-- Cupones automáticos que reemplazan a la promo de primera compra:
--  - Bienvenida (system_kind 'welcome'): envío + servicio gratis, un solo uso.
--  - Lealtad   (system_kind 'loyalty'): envío gratis cada N pedidos entregados, acumulable.
-- Ambos se otorgan solos (sin código), son globales y se muestran de solo lectura en el panel
-- del super admin. La comisión de un cupón de sistema se condona solo si covers_service.

ALTER TABLE coupons ADD COLUMN IF NOT EXISTS covers_service BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS system_kind VARCHAR;

INSERT INTO coupons (code, description, business_id, active, expires_at, covers_service, system_kind)
VALUES
  ('AYT-BIENVENIDA', 'Envío y servicio gratis de bienvenida', NULL, true, NULL, true, 'welcome'),
  ('AYT-LEALTAD', 'Envío gratis de lealtad', NULL, true, NULL, false, 'loyalty')
ON CONFLICT (code) DO NOTHING;

-- Quienes tenían la promo de primera compra reciben el cupón de bienvenida.
INSERT INTO coupon_redemptions (coupon_id, user_id, status, redeemed_at)
SELECT c.id, u.uid, 'available', now()
FROM users u
JOIN coupons c ON c.system_kind = 'welcome'
WHERE u.first_order_promo_available = true
ON CONFLICT (coupon_id, user_id) DO NOTHING;

-- La lealtad acumula varios créditos del mismo cupón por usuario.
ALTER TABLE coupon_redemptions DROP CONSTRAINT IF EXISTS coupon_redemptions_coupon_id_user_id_key;

-- Se retira la promo de primera compra.
ALTER TABLE users DROP COLUMN IF EXISTS first_order_promo_available;
DELETE FROM settings WHERE key = 'first_order_promo_enabled';

-- Cada cuántos pedidos entregados se otorga el cupón de lealtad.
INSERT INTO settings (key, value) VALUES ('loyalty_coupon_orders', '5')
ON CONFLICT (key) DO NOTHING;
