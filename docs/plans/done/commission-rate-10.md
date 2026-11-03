# Plan: comisión 10% por defecto y precio público calculado al vuelo

> **Estado:** Implementado — commit `674f9b4`. Sustituido por la comisión unificada al cumplidor
> (`comision-unificada-cumplidor.md`): la comisión de Aytencargo quedó en 5%.

## 1. Contexto

La comisión global se guardaba como setting `commission_rate` (editable en `/super/ajustes`) y se
**persistía un valor derivado** `products.public_price = ceil(price × (1 + rate/100))`. Cambiar la
comisión obligaba a recalcular todo el catálogo y mantener la columna sincronizada en create/update/
import/CSV/IA. Se busca: (a) subir la comisión por defecto de 5% a 10%, (b) una sola fuente para el
default y (c) dejar de guardar datos derivados.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | `products.public_price` | Se **elimina**; se calcula al vuelo con `computePublicPrice(price, rate)` |
| D2 | `commission_rate` efectivo | Se mantiene en `settings` (runtime, `/super/ajustes`) |
| D3 | Default de la comisión | `DEFAULT_COMMISSION_RATE` = env var `DEFAULT_COMMISSION_RATE`, fallback `10`; única fuente, consumida por `settingsRepository` |
| D4 | Migración `pricing-commission.sql` | Pasa a no-op (no siembra el setting ni crea la columna) |
| D5 | Instalaciones existentes | Migración `drop-public-price.sql` elimina la columna; el setting se actualiza a 10 con `UPDATE settings SET value='10'` |
| D6 | Snapshots de pedidos | `orders.subtotal/total/commission_amount` y `order_products.price` se mantienen (historial inmutable) |

## 3. Cambios

- **Backend**
  - `helpers/pricing.js`: `DEFAULT_COMMISSION_RATE` desde `process.env.DEFAULT_COMMISSION_RATE` (fallback 10).
  - `src/repositories/settingsRepository.js`: importa `DEFAULT_COMMISSION_RATE` (sin duplicar el 10).
  - `src/repositories/productRepository.js`: quita `public_price` de `PRODUCT_FIELDS` y elimina `recomputePublicPrices`.
  - `src/services/productService.js`: deja de calcular/guardar `public_price`.
  - `src/services/storefrontService.js`: lee `p.price` y calcula el precio con `computePublicPrice` (featured, stacks, búsqueda y storefront).
  - `src/services/orderService.js`: calcula `unitPrice` al vuelo; la comisión por línea sigue siendo `(unitPrice − price) × qty`.
  - `routes/super/settings.js`: el PUT solo guarda la tasa (sin recálculo).
  - `db/migrations/pricing-commission.sql` (no-op) y `db/migrations/drop-public-price.sql` (nueva) + registro en `db/setup.js`.
  - `.env.example` y `docker-compose.yml`: nueva env var `DEFAULT_COMMISSION_RATE`.
- **Tests**: `helpers/api.js` (insert sin `public_price`), `integration/settings.test.js` (valida setting y storefront) y `integration/driver-accept.test.js` (sin `UPDATE public_price`).
- **Docs**: `README.md`, `docs/file-inventory.md`, este plan y `plans/README.md`.

## 4. Criterios de aceptación

- [x] No queda ninguna referencia a `products.public_price` en el código.
- [x] El storefront y la cotización de pedidos aplican la comisión vigente al vuelo.
- [x] `computePublicPrice(27)` → `30`; tests unitarios verdes.
- [x] `npm run lint` sin warnings (backend y frontend).
- [ ] Instalación existente en producción: `UPDATE settings SET value = '10'` + reinicio (paso manual del operador).

## 5. Verificación

- `cd backend && npm run lint` ✅ y `frontend && npm run lint` ✅
- `./scripts/run-all-tests.sh unit` ✅ (backend Jest 22 suites/161 tests, frontend build, health checks)
- Manual en el entorno del usuario (pendiente): `UPDATE settings SET value = '10' WHERE key = 'commission_rate';`
