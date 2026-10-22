# Plan: verificación de ubicación al crear el pedido

> **Estado:** Descartado — la verificación de proximidad se eliminó por decisión de producto. Ahora solo se exige domicilio registrado + pin en el mapa. Ver `pending/order-address-required.md`.

## 1. Contexto

`CheckoutPage` confirma el pedido con `POST /orders`. El backend (`orderService.validateAndPrice`) valida horas, rango negocio↔dirección, stock y reputación, pero **no** verifica que el cliente esté físicamente en la dirección de entrega. Como medida anti-fraude se quiere comprobar, al crear el pedido, que la ubicación GPS actual del cliente coincida con la dirección de entrega seleccionada, con un radio de 100 m.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Radio | Fijo 100 m (`ORDER_PROXIMITY_RADIUS_M`) |
| D2 | Sin GPS (denegado/sin soporte) | Bloquear el pedido |
| D3 | Precisión | Tolerar: permitir si `distancia − min(accuracy, 100) ≤ 100` |
| D4 | Alcance | Solo al crear el pedido (no al modificar) |
| D5 | Dirección a comparar | La dirección seleccionada en el checkout (por defecto la activa) |
| D6 | Autoridad | Backend valida la distancia; el frontend hace el pre-chequeo para UX |

## 3. Cambios

- **Backend**
  - `src/services/orderService.js`: constante `ORDER_PROXIMITY_RADIUS_M = 100` y `assertCustomerNearby(address, payload)`; `create` la invoca tras `validateAndPrice`. `quote` devuelve `proximity_radius_m`.
  - Códigos: `current_location_required` (400) y `location_mismatch` (403).
  - `update`: sin cambios.
- **Frontend**
  - `contexts/LocationContext.jsx`: `getCurrentPosition()` (GPS fresco, `enableHighAccuracy`, `maximumAge: 0`) que devuelve `{lat,lng,accuracy}` sin persistir.
  - `pages/CheckoutPage.jsx`: al tocar "Confirmar pedido" pide GPS en el gesto directo; sin GPS bloquea; fuera del radio abre modal de mismatch (reintentar / cambiar dirección); dentro abre la confirmación y envía `current_latitude/longitude/accuracy` en `POST /orders`.
  - `utils/messages.js`: mensajes nuevos.
- **Tests**
  - `tests/integration/orders.test.js`: `orderPayload` incluye coords actuales = dirección; casos dentro/fuera/sin coords.
- **Docs**: este plan, `design-rules.md`, `plans/README.md`, `file-inventory.md`.

## 4. Criterios de aceptación

- [x] Sin GPS → no se crea el pedido y se pide activar la ubicación.
- [x] Fuera de 100 m (con tolerancia de precisión) → 403 `location_mismatch` y modal con la distancia.
- [x] Dentro del radio → se crea el pedido con las coords actuales.
- [x] Sin coords actuales en el payload → 400 `current_location_required`.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm test` ✅ (17 suites, 127 tests)
- Pendiente: verificación manual en móvil (dentro y fuera de la dirección) antes de mover a `done/` con el commit.

> **Caveat:** las coords actuales las envía el cliente; el backend valida la distancia pero no puede impedir spoofing. Es una disuasión, no seguridad fuerte.
