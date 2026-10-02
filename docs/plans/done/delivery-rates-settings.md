# Plan: tarifas de envío configurables por super admin

> **Estado:** Implementado — commit `ba43948` (repo `ecomdelivery`).

## 1. Contexto

El envío es compuesto (`helpers/delivery.js`):

```
distanceFee = ceil(distancia_m / delivery_meters_per_peso)
productFee  = Σ (unit_key === 'kg' ? delivery_peso_per_kg : delivery_peso_per_product) × cantidad
```

Las tarifas ya existían como settings (`delivery-fee.sql`, defaults `25`, `1`, `2`) y `GET /api/config`
las exponía, pero **no se podían editar**: `PUT /_super/settings` no las aceptaba y `SettingsPage`
no las mostraba. Se quiere que el super admin ajuste el **precio por distancia** y el **precio por
producto** (y por kilo) desde Ajustes.

El duplicado cliente `computeDeliveryFee` en `frontend/src/services/orderService.js` está exportado
pero **sin uso**; el cálculo efectivo es server-side.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Representación de la distancia | Mantener `delivery_meters_per_peso` (metros por $1); solo exponerlo en la UI |
| D2 | Tarifas por producto/kilo | Exponer ambas (los productos `kg` se cobran distinto) |
| D3 | Migración | Ninguna: los settings ya existen |
| D4 | API de lectura | `GET /_super/settings` agrega un objeto `delivery` (consistente con `office`) |
| D5 | Invalidación | Limpiar `["super","settings"]`, `["config"]` y `["driver"]` al guardar |

## 3. Cambios

- **Backend** (`routes/super/settings.js`): `GET` incluye `delivery`; `PUT` valida y acepta
  `delivery_meters_per_peso` (> 0, ≤ 100000), `delivery_peso_per_product` y `delivery_peso_per_kg`
  (0–10000), con códigos `invalid_delivery_*`.
- **Frontend** (`pages/super/SettingsPage.jsx`): sección **Envío** con los tres campos, validación
  y envío al endpoint; invalida `config`.
- **Tests** (`backend/tests/integration/settings.test.js`): persisten tarifas, `/api/config` las
  refleja y se rechazan valores inválidos.
- **Docs**: `file-inventory.md`, `backend-rules.md`, `README.md` y este plan.

## 4. Criterios de aceptación

- [ ] El super admin edita metros-por-peso, precio por producto y por kilo y persisten.
- [ ] `/api/config` y los quotes server-side usan las tarifas actualizadas.
- [ ] Valores inválidos se rechazan con 400.
- [ ] `npm run lint` (backend + frontend), build y tests pasan.

## 5. Commits

- `ba43948` — `feat(super): tarifas de envío y límites de reputación configurables`.
