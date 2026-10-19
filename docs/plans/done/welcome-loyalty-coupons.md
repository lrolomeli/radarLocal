# Plan: cupones automáticos — bienvenida y lealtad

> **Estado:** Implementado — commit `9ac2970` (repo `ecomdelivery`).

## 1. Contexto

Hoy el beneficio de registro es la **promo primera compra** (`users.first_order_promo_available` + setting
`first_order_promo_enabled`): envío + servicio gratis en el primer pedido entregado, oculta en el checkout,
consumida al **entregar** y deshabilitable por toggle. Los **cupones** (`coupons`/`coupon_redemptions`) son
códigos manuales que dan **solo envío** y el usuario canjea a mano en `/cupones`.

Se reemplaza la promo por **dos cupones automáticos** (sin código, otorgados por el sistema) y se conservan
los cupones manuales:

- **Bienvenida** (`AYT-BIENVENIDA`): al crear la cuenta. Envío **+ servicio** gratis (`total = subtotal`).
  Un solo uso.
- **Lealtad** (`AYT-LEALTAD`): cada **N** pedidos entregados. **Solo envío** gratis (la comisión sí se cobra).
  Acumulable (uno por cada múltiplo de N).

Ambos son globales (cualquier negocio), un crédito = un pedido, y **no canjeables por código**.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Bienvenida | Envío + servicio gratis, un solo uso, automático al registrar. |
| D2 | Lealtad | Solo envío gratis (sí cobra comisión), uno por cada N, acumulable. |
| D3 | N | Configurable en `/super/ajustes`, default **5**; el toggle `active` del cupón apaga el programa. |
| D4 | Conteo | Total de pedidos entregados del cliente (incluye previos): al siguiente delivery se otorgan los pendientes. |
| D5 | Canje | Los cupones de sistema **no** se canjean por código; solo se otorgan solos. |
| D6 | Super admin | Ambos visibles en `/super/cupones` de **solo lectura** (badge "Automático"), con toggle activo; sin editar/borrar. |
| D7 | Promo anterior | Se retira; la migración otorga bienvenida a quienes hoy tienen `first_order_promo_available = true`. |
| D8 | Checkout | El usuario elige el descuento; los créditos repetidos se agrupan (una opción por código). |
| D9 | Modelo | `coupons.system_kind` (`NULL` manual / `'welcome'` / `'loyalty'`) + `coupons.covers_service`. |

### Notas de comportamiento

- Por el contador total (D4), un usuario con entregas previas recibirá los cupones de lealtad pendientes en su
  **siguiente** entrega (`earned − granted`).
- En `/cupones` los créditos repetidos se muestran **agrupados** con conteo (`xN`).
- `coupon_redemptions` pierde el `UNIQUE (coupon_id, user_id)` para permitir la acumulación del cupón de lealtad;
  la unicidad de los cupones manuales se conserva en el servicio (`findRedemptionByUserAndCoupon` en `redeem`).

## 3. Migración `backend/db/migrations/welcome-loyalty-coupons.sql`

- `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS covers_service BOOLEAN NOT NULL DEFAULT false;`
- `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS system_kind VARCHAR;`
- Insertar (idempotente, `ON CONFLICT (code) DO NOTHING`):
  - `AYT-BIENVENIDA`: `business_id NULL`, `active true`, `expires_at NULL`, `covers_service true`, `system_kind 'welcome'`.
  - `AYT-LEALTAD`: `business_id NULL`, `active true`, `expires_at NULL`, `covers_service false`, `system_kind 'loyalty'`.
- Backfill de bienvenida: crear `coupon_redemptions` (`available`) para
  `users.first_order_promo_available = true` (`ON CONFLICT (coupon_id, user_id) DO NOTHING`).
- `ALTER TABLE coupon_redemptions DROP CONSTRAINT IF EXISTS coupon_redemptions_coupon_id_user_id_key;`
- `ALTER TABLE users DROP COLUMN IF EXISTS first_order_promo_available;`
- `DELETE FROM settings WHERE key = 'first_order_promo_enabled';`
- `INSERT INTO settings (key, value) VALUES ('loyalty_coupon_orders', '5') ON CONFLICT (key) DO NOTHING;`
- Registrar en `backend/db/setup.js` (array `MIGRATIONS`, al final).

## 4. Backend

### Repositorios
- `couponRepository.js`
  - `COUPON_SELECT` con `c.covers_service`, `c.system_kind`.
  - `findSystemCoupon(db, kind)` → cupón `system_kind = kind` activo y no expirado.
  - `countRedemptionsForCouponUser(db, couponId, userId)` (todas las redemptions, cualquier estado).
  - `listRedemptionsByUser`: agregar `c.covers_service`, `c.system_kind`.
  - `listAvailableForBusiness`: agregar `c.covers_service` y **deduplicar por cupón**
    (`DISTINCT ON (c.code) ... ORDER BY c.code, r.redeemed_at`) para mostrar una opción por código.
- `orderRepository.js`: `countDeliveredByUser(db, userId)`; quitar `findActivePromoOrder`.

### Servicios
- `couponService.js`
  - `grantWelcome(db, uid)`: si no existe redemption previa de `welcome`, la crea.
  - `grantLoyalty(db, uid)`: `earned = floor(entregados / N)`, `granted = redemptions existentes`,
    crea las faltantes (idempotente; cubre histórico). No hace nada si el cupón está inactivo.
  - `redeem`: rechaza cupones `system_kind IS NOT NULL` (`coupon_not_redeemable`).
  - `decorateRedemption`: expone `covers_service` y `system_kind`.
- `discountService.js`: sin promo; en cupón `discountAmount = covers_service ? round2(comisión + envío) : envío`.
- `orderService.js`: `quote`/`validateAndPrice` sin `promo_available`; `available_coupons` con `covers_service`;
  en `deliver` llamar `grantLoyalty`.
- `driverService.js`: en `deliverOrder` llamar `grantLoyalty`; quitar el bloque de promo.
- `authService.js`: `register` → `grantWelcome` y devolver `welcome_coupon: { code, description } | null`;
  quitar `first_order_promo`/`buildFirstOrderPromo` de `register`/`login`/`getMe`.
- `userRepository.js`: quitar `firstOrderPromo` del INSERT; borrar `setFirstOrderPromoAvailable`.
- `settingsRepository.js`: agregar `getLoyaltyCouponOrders(db)` (default 5); quitar `getFirstOrderPromoEnabled`.

### Rutas
- `routes/super/settings.js`: quitar `first_order_promo_enabled` (GET/PUT); agregar `loyalty_coupon_orders`
  (entero ≥ 1).
- `routes/super/coupons.js`: `PUT`/`DELETE` rechazan cupones de sistema (`is_system`) con 400; en `PUT` solo
  se permite `active`.

## 5. Frontend

- `pages/CheckoutPage.jsx`: quitar el radio "Promo primera compra" y la selección `first_order`; etiquetar por
  `covers_service` ("Envío y servicio gratis" / "Envío gratis"); default `none`.
- `pages/CartPage.jsx`: quitar el cero de servicio por promo (`first_order_promo`).
- `pages/super/SettingsPage.jsx`: quitar el toggle "Promo primera compra"; agregar "Cupón de lealtad cada N
  entregas".
- `pages/super/CouponsPage.jsx`: cupones de sistema de solo lectura (badge "Automático" — Bienvenida/Lealtad),
  sin editar/borrar; conservan el toggle activo.
- `pages/CouponsPage.jsx` (cliente): agrupar créditos repetidos por código con conteo (`xN`); etiquetas
  "Envío y servicio gratis" / "Envío gratis".
- `pages/RegisterPage.jsx`: toast "Te regalamos un cupón de bienvenida" usando `welcome_coupon`.
- `components/orders/OrderCard.jsx`: etiqueta genérica "Cupón".

## 6. Pruebas y documentación

- `backend/tests/helpers/db.js`: quitar `first_order_promo_enabled`; en `resetData` reinsertar los cupones de
  sistema (se truncan con `coupons`) y el setting `loyalty_coupon_orders`.
- `backend/tests/integration/promo-coupons.test.js`: reescribir al modelo nuevo:
  bienvenida al registrar (aparece en `/coupons/mine`, descuento = comisión + envío, un solo uso, se restaura
  al cancelar); lealtad cada N con acumulación e idempotencia; cupones de sistema no canjeables; manuales
  siguen dando solo envío; deshabilitar el cupón de sistema lo saca de disponibles/otorgamiento.
- Docs: crear `docs/plans/pending/welcome-loyalty-coupons.md` (+ fila en `docs/plans/README.md`); mover
  `docs/plans/done/first-order-promo.md` a `deprecated/` con nota de a dónde derivó; actualizar
  `docs/file-inventory.md` (nueva migración, cambios en servicios/rutas/UI, quitar referencias a la promo) y
  `docs/plans/done/coupons.md`.

## 7. Criterios de aceptación

- [ ] Al registrarse, `AYT-BIENVENIDA` aparece de inmediato en `/cupones` y descuenta envío + servicio
      (total = subtotal), un solo uso.
- [ ] Cada N entregas se otorga `AYT-LEALTAD` (solo envío, sí cobra comisión), acumulable y sin duplicar al
      re-entregar.
- [ ] N y el on/off del programa de lealtad se controlan desde el super admin.
- [ ] Los cupones de sistema no se canjean por código y salen de solo lectura en `/super/cupones`.
- [ ] Los cupones manuales siguen dando solo envío y se canjean por código.
- [ ] Ya no existe la promo de primera compra ni su toggle/setting/columna.
- [ ] `npm run lint` (backend + frontend), `npm run build` y las pruebas pasan.

## 8. Verificación

- Backend: `cd backend && npm run lint && npm test` (preguntar antes de ejecutar).
- Frontend: `cd frontend && npm run lint && npm run build` (preguntar antes de ejecutar).
- Manual con `?app=1`: registro → `/cupones` (bienvenida visible) → checkout (total = subtotal); N entregas →
  cupón de lealtad (solo envío, con comisión).

## 9. Seguimiento

- `migrations/welcome-coupon-backfill.sql`: otorga la bienvenida a las cuentas creadas **antes** de la
  migración original que no tenían `first_order_promo_available = true` (quedaban sin cupón). Es idempotente:
  no duplica canjes existentes.
