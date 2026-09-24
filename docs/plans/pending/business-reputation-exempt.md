# Plan: negocios exentos del límite de reputación

> **Estado:** En implementación.

## 1. Contexto

El límite de reputación (saldo pendiente acumulado) aplica a todos los negocios. Se quiere permitir que ciertos negocios, **autorizados por el super administrador**, queden exentos: en ellos el cliente puede comprar **sin límite**. Como los puntos de reputación se siguen otorgando al entregar (`subtotal`), comprar en estos negocios es una vía rápida para que el cliente suba de nivel y, con ello, su límite en los demás negocios.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Campo | `businesses.reputation_exempt BOOLEAN NOT NULL DEFAULT false` |
| D2 | Autorización | Solo super admin (ruta `PUT /_super/businesses/:id`); el admin del negocio no puede cambiarlo |
| D3 | Alcance | Exime del **límite** de compra; los puntos de reputación se siguen acumulando al entregar |
| D4 | Pedidos | Si el negocio está exento, `validateAndPrice` no bloquea; `quote` expone `reputation_exempt` |
| D5 | UI cliente | Badge "Sin límite de reputación" en el negocio y aviso en el carrito (no bloquea) |

## 3. Cambios

- **Backend**
  - Migración `db/migrations/business-reputation-exempt.sql` + registro en `db/setup.js`.
  - `repositories/businessRepository.js`: `reputation_exempt` en `BUSINESS_FIELDS`.
  - `services/storefrontService.js`: expone `reputation_exempt` en directorio, stacks, búsqueda y storefront.
  - `routes/super/businesses.js`: acepta `reputation_exempt` en crear/actualizar.
  - `services/orderService.js`: si `business.reputation_exempt`, calcula la reputación pero no bloquea; `quote` incluye `reputation_exempt`.
- **Frontend**
  - `contexts/CartContext.jsx`: guarda `reputation_exempt` en el negocio del carrito.
  - `pages/CartPage.jsx`: no bloquea en negocios exentos y muestra un aviso.
  - `pages/BusinessPage.jsx`: badge "Sin límite de reputación".
  - `pages/super/BusinessesPage.jsx`: botón para autorizar/revocar la exención y badge "Sin límite".
- **Tests**
  - `helpers/api.js`: `createBusiness` acepta `reputationExempt`.
  - `tests/integration/orders.test.js`: quote/creación sin límite en negocio exento.
  - `tests/integration/super-businesses.test.js`: autorizar/revocar y 403 para no super admin.
- **Docs**: este plan, `plans/README.md`, `file-inventory.md`, `rules/backend-rules.md`, `rules/design-rules.md`.

## 4. Criterios de aceptación

- [x] Un negocio exento permite cotizar/crear pedidos por encima del límite de reputación.
- [x] Los puntos de reputación se siguen otorgando al entregar.
- [x] Solo el super admin autoriza/revoca la exención; otros usuarios reciben 403.
- [x] El carrito no bloquea en negocios exentos y muestra el aviso.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (18 suites, 133 tests)
- Pendiente: prueba manual (autorizar un negocio y comprar sin límite).
