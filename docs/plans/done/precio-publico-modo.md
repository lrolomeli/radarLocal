# Precio al público: inflar producto vs comisión de servicio al final

> **Estado:** Implementado — commit `f26445d`
>
> **Nota (posterior):** el modo `per_product` fue **eliminado**; el precio público es siempre
> `order_service` (precio base + línea «Servicio») y el límite de reputación se calcula sobre el
> subtotal de productos base. Ver `docs/plans/pending/limite-compra-base-sin-per-product.md`.

## Contexto

Hoy el precio público de cada producto se calcula inflando el precio base con la comisión
global: `ceil(base × (1 + comisión / 100))`. El cliente paga ese precio inflado por producto y
la comisión queda oculta dentro de cada línea (`commission_amount = Σ(público − base) × qty`).

Se quiere poder elegir, desde los ajustes del super admin, entre:

1. **Inflar cada producto** (comportamiento actual).
2. **Comisión de servicio al final:** mostrar los productos a precio base y agregar una sola
   línea "Servicio" en la cuenta, calculada sobre el subtotal ordenado y redondeada hacia
   arriba (ceiling) para que no tenga decimales.

## Decisiones

| # | Decisión | Valor |
|---|---|---|
| D1 | Nombre del setting | `pricing_mode` |
| D2 | Valores | `per_product` (inflar) y `order_service` (comisión al final) |
| D3 | Default | `order_service` |
| D4 | Composición en `order_service` | `total = base + servicio + envío`; `servicio = ceil(base × tasa/100)` |
| D5 | Ceiling | Solo a la comisión (el subtotal base puede conservar decimales) |
| D6 | Nombre de la línea | "Servicio" |
| D7 | Visibilidad | Línea visible en carrito, checkout, confirmación y detalle |
| D8 | Base de reputación | `order_service`: total final (base + servicio + envío). `per_product`: subtotal (sin envío, como hoy) |
| D9 | Snapshot | `orders.pricing_mode` y `orders.reputation_amount` por pedido (el historial no cambia si se cambia de modo) |

## Cambios

### Backend

- `helpers/pricing.js`: `computeServiceCommission` y `computeUnitPrice(base, rate, mode)`.
- `src/repositories/settingsRepository.js`: default `pricing_mode` y `getPricingMode`.
- `routes/super/settings.js`: leer/actualizar `pricing_mode` (validación de enum).
- `routes/businesses.js` (`GET /api/config`): exponer `pricing_mode` y `commission_rate`.
- `src/services/orderService.js`: `validateAndPrice` ramifica por modo; recalcula total,
  `deliveryFee` antes de reputación, `reputationAmount` y snapshots en create/update.
- `src/repositories/orderRepository.js`: persistir `pricing_mode`/`reputation_amount`;
  `sumActiveReputation`.
- `src/services/orderReputation.js`: límite/saldo sobre `reputation_amount`.
- `src/services/orderEvents.js`: serializar `commission_amount`/`reputation_amount`.
- `src/services/storefrontService.js`: precio base en `order_service`.
- Migración `db/migrations/pricing-mode.sql` (registrada en `db/setup.js`).

### Frontend

- `pages/super/SettingsPage.jsx`: selector de modo.
- `pages/CartPage.jsx`: línea "Servicio" y total; pre-check de reputación.
- `pages/CheckoutPage.jsx`: línea "Servicio" desde el quote.
- `components/orders/OrderCard.jsx` y `components/cart/OrderConfirmationModal.jsx`: línea.

### Tests

- `unit/pricing.test.js`: `computeServiceCommission`.
- `integration/settings.test.js`: `pricing_mode` y storefront a base.
- `integration/orders.test.js`: fijar `per_product` donde aplique y agregar casos `order_service`.

### Documentación

`README.md`, `docs/rules/backend-rules.md`, `docs/specs/reputation.md`,
`docs/file-inventory.md`, `docs/plans/README.md`.

## Criterios de aceptación

- [ ] `per_product`: precios públicos idénticos a hoy; sin línea "Servicio".
- [ ] `order_service`: catálogo a precio base; pedido = base + `ceil(base×tasa/100)` + envío.
- [ ] La comisión es entera (sin decimales).
- [ ] Cambiar de modo no altera pedidos históricos (snapshot por pedido).
- [ ] Reputación: `order_service` sobre el total; `per_product` sobre el subtotal.
- [ ] `npm run lint` sin warnings y `./scripts/run-all-tests.sh unit` en verde.
