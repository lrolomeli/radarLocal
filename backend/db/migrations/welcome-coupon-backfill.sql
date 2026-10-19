-- Otorga el cupón de bienvenida a las cuentas creadas antes de que existiera el
-- otorgamiento automático (welcome-loyalty-coupons). Idempotente: no duplica el
-- canje si el usuario ya lo tiene, ya lo usó o ya lo perdió.

INSERT INTO coupon_redemptions (coupon_id, user_id, status, redeemed_at)
SELECT c.id, u.uid, 'available', now()
FROM coupons c
CROSS JOIN users u
WHERE c.system_kind = 'welcome'
  AND c.active = true
  AND (c.expires_at IS NULL OR c.expires_at > now())
  AND NOT EXISTS (
    SELECT 1
    FROM coupon_redemptions r
    WHERE r.user_id = u.uid
      AND r.coupon_id = c.id
  );
