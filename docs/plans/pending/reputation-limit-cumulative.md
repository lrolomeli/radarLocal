# Plan: límite de reputación acumulado sobre pedidos sin pagar

> **Estado:** En implementación.

## 1. Contexto

El límite del cliente se evaluaba **por pedido**: `validateAndPrice` comparaba el `subtotal` del pedido nuevo contra `reputation.limit` (`orderService.js:212-218`), sin considerar los pedidos que el cliente ya tenía activos sin pagar. Esto permitía acumular deuda creando varios pedidos que individualmente cabían en el límite.

Se quiere que el límite sea un tope sobre el **saldo pendiente acumulado**: la suma de pedidos no pagados más el pedido nuevo no debe superar el límite. El pago es siempre en efectivo contra entrega (`payment_method: "cash"`), por lo que "sin pagar" equivale a pedido no entregado.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Monto acumulado | `subtotal` (productos), consistente con puntos/límite |
| D2 | Estados que cuentan | `pending, accepted, at_store, on_the_way, arrived` |
| D3 | Estados que no cuentan | `delivered` (pagado), `cancelled`, `unfulfilled` |
| D4 | Fórmula de puntos | Sin cambios (1 punto = $1 de subtotal entregado) |
| D5 | Regla | `saldo_pendiente + subtotal_nuevo > límite` → 403 `reputation_limit` |
| D6 | Modificación | `update` excluye el propio pedido (`excludeOrderId`) |
| D7 | Concurrencia | Lock `SELECT ... FOR UPDATE` de `users.uid` dentro de la transacción en `create`/`update` |

## 3. Cambios

- **Backend**
  - `repositories/orderRepository.js`: `sumActiveSubtotal(q, userId, { statuses, excludeOrderId })`.
  - `src/services/orderReputation.js` (nuevo): `ACTIVE_ORDER_STATUSES`, `getReputation` (`points/level/limit/outstanding/available`) y `assertWithinReputationLimit`.
  - `src/services/orderService.js`: `validateAndPrice(db, user, payload, { excludeOrderId })` usa `assertWithinReputationLimit`; `quote` expone `outstanding`/`available`; `create` y `update` toman lock del usuario y validan dentro de la transacción.
  - `src/repositories/settingsRepository.js`: `getReputationConfig`/`getDeliveryConfig` leen settings de forma secuencial (evita `Promise.all` sobre la conexión de la transacción).
  - `/me` (`authService.buildReputation`) sin cambios.
- **Frontend**
  - `utils/orders.js` (nuevo): `ACTIVE_ORDER_STATUSES` / `isActiveOrder`, usado por `HomePage`.
  - `pages/CartPage.jsx`: saldo pendiente desde `["orders","mine"]`; bloquea si `saldo + subtotal > límite`; pasa `outstanding` al modal.
  - `components/cart/ReputationLimitModal.jsx`: estrellas del nivel actual (0–5, corregidas para nivel 0), mensaje para subir de nivel y **límite actual** (se eliminó el desglose "Pedidos sin pagar / Este pedido / Límite").
  - `pages/CheckoutPage.jsx`: sin cambios (el `quote` 403 ya muestra el error y deshabilita el botón).
- **Tests**
  - `tests/integration/orders.test.js`: quote con `outstanding`/`available`, bloqueo acumulado, update que excluye su propio pedido y exclusión de cancelados/entregados.
- **Docs**: este plan, `plans/README.md`, `file-inventory.md`, `rules/backend-rules.md`, `rules/design-rules.md`.

## 4. Criterios de aceptación

- [x] Un pedido que, sumado a los activos, excede el límite → 403 `reputation_limit` (en `quote` y `create`).
- [x] Un pedido que cabe en el saldo restante → se crea.
- [x] Modificar un pedido no lo cuenta dos veces.
- [x] `delivered`/`cancelled`/`unfulfilled` no suman al saldo.
- [x] El carrito bloquea con `saldo + subtotal > límite` y el card abre el modal.
- [x] El modal muestra el mensaje para subir de nivel, las estrellas del nivel (nivel 0 = 0 estrellas) y el límite actual.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (17 suites, 130 tests)
- Pendiente: prueba manual (cliente con un pedido activo que no pueda exceder el saldo).
