# Plan: envío por bloques configurable (tamaño y precio)

> **Estado:** Implementado — commit `670b72c` (repo `ecomdelivery`).

## 1. Contexto

El envío por distancia está **fijo en código** (`backend/helpers/delivery.js`):
`computeDeliveryFee(distanceKm) = ceil(distancia_m / 100) × 5`, con
`DELIVERY_BLOCK_METERS = 100` y `DELIVERY_BLOCK_PRICE = 5` como constantes. No es
configurable y ya no depende de la cantidad ni del tipo de producto (se eliminó el cargo
por producto/kilo). En `/super/ajustes` la sección **Envío** solo permite el máximo de
artículos por pedido (`order_max_items`).

Se quiere que el super admin ajuste desde la UI el **tamaño del bloque** (metros) y el
**precio por bloque** (pesos), sin editar código.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Modelo | `envío = ceil(distancia_m / delivery_block_meters) × delivery_block_price` |
| D2 | Settings | `delivery_block_meters` (default **100**) y `delivery_block_price` (default **4**) |
| D3 | Tipos | Enteros positivos (`≥ 1`, `≤ 10000`); **sin decimales** y **sin envío gratis** (mínimo 1) |
| D4 | UI | Sección **Envío** de `/super/ajustes` (dos campos + máximo de artículos) |
| D5 | API | `GET/PUT /api/_super/settings`; no se expone en `GET /api/config` (el frontend no calcula el envío) |
| D6 | Migración | `delivery-block-config.sql` inserta ambos settings con sus defaults |
| D7 | Impacto | Solo cotizaciones/pedidos nuevos; los pedidos existentes conservan su `delivery_fee` |

## 3. Cambios

### Backend
- `src/repositories/settingsRepository.js`: `DEFAULTS.delivery_block_meters`/`delivery_block_price`;
  `getDeliveryBlockMeters` y `getDeliveryBlockPrice`.
- `helpers/delivery.js`: defaults `DEFAULT_DELIVERY_BLOCK_METERS`/`DEFAULT_DELIVERY_BLOCK_PRICE`;
  `computeDeliveryFee(distanceKm, { blockMeters, blockPrice })`.
- `src/services/orderService.js`: lee ambos settings y los pasa al cálculo.
- `routes/super/settings.js`: `GET` incluye ambos; `PUT` valida enteros (`invalid_delivery_block_meters`,
  `invalid_delivery_block_price`).
- Migración `db/migrations/delivery-block-config.sql` + alta en `db/setup.js`.

### Frontend
- `pages/super/SettingsPage.jsx`: dos inputs (tamaño del bloque y precio por bloque), validación y
  envío; copy actualizado (sin "y por producto").

### Tests
- `tests/unit/fee.test.js`: default (100 m / $4) y config custom.
- `tests/integration/orders.test.js`: envío por distancia 45 → 36 y totales.
- `tests/integration/settings.test.js`: persistencia/GET, rechazo de inválidos y quote con config cambiada.
- `tests/helpers/db.js`: seed de ambos settings.

### Docs
- `README.md`, `docs/rules/backend-rules.md`, `docs/file-inventory.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] `envío = ceil(dist_m / delivery_block_meters) × delivery_block_price`.
- [x] El super admin edita el tamaño del bloque y el precio desde `/super/ajustes` y persisten.
- [x] Valores inválidos (0, negativos, decimales, > 10000) se rechazan con 400.
- [x] `quote`/`create` usan los valores configurados.
- [x] `npm run lint` (backend + frontend) y `npm test` backend pasan (204 tests).

## 5. Commits

- `670b72c` — `feat(envio): precio y tamaño del bloque configurables desde /super/ajustes`.
