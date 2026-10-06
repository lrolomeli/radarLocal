# Plan: límite de compra sobre productos base y eliminación de `per_product`

> **Estado:** Implementado — commit `6c7c51b` (repo `ecomdelivery`).

## 1. Contexto

El límite de compra del cliente se evalúa sobre `orders.reputation_amount` (`orderService.js`).
Hoy ese valor depende del `pricing_mode`:

- `order_service` (default): `reputation_amount = total` = productos + **servicio** + **envío**.
- `per_product`: `reputation_amount = subtotal` público (con la comisión embebida).

Se detectaron dos problemas:

1. El límite debería medir solo el **valor de los productos base**, pero en `order_service`
   incluye servicio y envío.
2. El carrito (`CartPage`) compara `subtotal + servicio` (sin envío), distinto al backend.

Además, el modo `per_product` **ya no se usará**. Se elimina el modo (no la columna de snapshot
histórico) y se deja solo `order_service` (precio base + línea «Servicio»).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Base del límite | Solo productos base (`subtotal`), sin servicio ni envío |
| D2 | Alcance temporal | Solo pedidos nuevos; pedidos activos conservan su `reputation_amount` histórico |
| D3 | Modo de precio | Se elimina `per_product`; el precio público es siempre precio base + línea «Servicio» |
| D4 | Snapshot histórico | Se conserva `orders.pricing_mode` para renderizar pedidos viejos `per_product` sin línea «Servicio» |
| D5 | Setting `pricing_mode` | Se deja de exponer y editar; los pedidos nuevos quedan en `order_service` |
| D6 | Migración | Nueva migración `pricing-mode-default.sql` cambia el default de la columna a `order_service` |

## 3. Cambios

### Backend
- `helpers/pricing.js`: quitar `PRICING_MODES`, `DEFAULT_PRICING_MODE`, `normalizePricingMode`,
  `computePublicPrice` y `computeUnitPrice`. Conservar `DEFAULT_COMMISSION_RATE` y
  `computeServiceCommission`.
- `src/repositories/settingsRepository.js`: quitar `pricing_mode` de `DEFAULTS` y `getPricingMode`.
- `routes/super/settings.js`: quitar `pricing_mode` del `GET` y el bloque `PUT`.
- `routes/businesses.js` (`GET /api/config`): quitar `pricing_mode` (se conserva `commission_rate`).
- `src/services/storefrontService.js`: eliminar `getPricing`; el precio queda como viene de la DB.
- `src/services/orderService.js`: `unitPrice = Number(product.price)`,
  `commissionAmount = computeServiceCommission(subtotal, rate)`, quitar `perProductPricing`.
  **`reputationAmount = subtotal`** (productos base). Sigue guardando `pricing_mode` = `order_service`.
- `src/repositories/orderRepository.js`: default `'per_product'` → `'order_service'`.
- `db/migrations/pricing-mode-default.sql`: `ALTER TABLE orders ALTER COLUMN pricing_mode SET DEFAULT 'order_service'`.

### Frontend
- `pages/super/SettingsPage.jsx`: quitar `PRICING_MODES`, estado `mode`, radios y `pricing_mode` del payload.
- `pages/CartPage.jsx`: mostrar la línea «Servicio» siempre; límite con `outstanding + subtotal`.
- `pages/CheckoutPage.jsx`: mostrar «Servicio» siempre.
- `isOrderServiceMode` se conserva para `OrderCard`/`OrderConfirmationModal` (histórico).

### Tests
- `tests/unit/pricing.test.js`: quitar casos de `computePublicPrice`, `computeUnitPrice` y `normalizePricingMode`.
- `tests/integration/settings.test.js`: quitar tests del modo de precio y aserciones de `pricing_mode` en `/api/config`; storefront a precio base.
- `tests/helpers/db.js`: `pricing_mode` → `order_service`.
- `tests/integration/orders.test.js`: el bloque `order_service` pasa a ser el comportamiento por defecto; `reputation_amount` = subtotal (sin servicio ni envío).

### Docs
- `docs/specs/reputation.md`, `docs/rules/backend-rules.md`: límite = subtotal base.
- `README.md`, `docs/file-inventory.md`: quitar `per_product`.
- `docs/plans/done/precio-publico-modo.md`: nota de reversión.
- `docs/plans/README.md`: fila de este plan.

## 4. Criterios de aceptación

- [x] `orders.reputation_amount` de pedidos nuevos = `subtotal` (productos base), sin servicio ni envío.
- [x] El carrito bloquea con `saldo pendiente + subtotal > límite` y no con el total.
- [x] El storefront muestra precios base y la cuenta agrega una línea «Servicio» redondeada.
- [x] No queda ninguna referencia funcional a `per_product` en backend ni frontend.
- [x] Los pedidos históricos `per_product` se siguen mostrando sin línea «Servicio».
- [x] `npm run lint`/`npm test` (backend) y `npm run lint`/`npm run build` (frontend) pasan.

## 5. Verificación

- `cd backend && npm run lint` ✅ y `npm test` ✅ (24 suites, 187 tests)
- `cd frontend && npm run lint` ✅ y `npm run build` ✅

## 6. Commits

- `6c7c51b` — `feat(orders): límite sobre productos base y elimina modo per_product`
