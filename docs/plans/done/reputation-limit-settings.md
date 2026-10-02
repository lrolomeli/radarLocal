# Plan: límite de compra por reputación editable en super admin

> **Estado:** Implementado — commit `ba43948` (repo `ecomdelivery`).

## 1. Contexto

El límite de compra del cliente sale de `reputationLimit(nivel)` (`helpers/reputation.js`):

```
min(maxOrder, baseLimit + limitStep · (nivel·(nivel+1)/2))
```

Hoy `reputation_base_limit` (nivel 0, default 125), `reputation_limit_step` (25) y
`reputation_max_order` (tope, 1000) existen como settings y alimentan `/me`, quote/create de
pedidos y las vistas del repartidor, pero **no son editables** desde el panel de super admin.
Se quiere poder ajustar el **monto inicial del nivel 0** (p. ej. 200) y el **tope máximo de
compra**; los incrementos por nivel quedan igual.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Exponer `reputation_base_limit` y `reputation_max_order`; `reputation_limit_step` fijo en 25 |
| D2 | Consistencia | El límite inicial no puede superar el tope máximo → 400 `invalid_reputation_limits` |
| D3 | API de lectura | `GET /_super/settings` agrega objeto `reputation` (consistente con `office`/`delivery`) |
| D4 | Migración | Ninguna: los settings ya existen (`reputation.sql`) |

## 3. Cambios

- **Backend** (`routes/super/settings.js`): `GET` incluye `reputation`; `PUT` valida
  `reputation_base_limit` (0–1000000) y `reputation_max_order` (> 0–1000000) y la relación
  `base ≤ max` (leyendo la config actual cuando solo se envía uno).
- **Frontend** (`pages/super/SettingsPage.jsx`): sección **Reputación** con ambos campos,
  validación y envío; invalida `["super","settings"]`, `["config"]`, `["driver"]` y `["me"]`.
- **Tests** (`backend/tests/integration/settings.test.js`): persisten los límites, un cliente
  nuevo ve el límite inicial en `/me`, y se rechazan valores inválidos.
- **Docs**: `specs/reputation.md`, `rules/backend-rules.md`, `file-inventory.md` y este plan.

## 4. Criterios de aceptación

- [ ] El super admin edita el límite inicial (nivel 0) y el tope máximo y persisten.
- [ ] El `/me` de un cliente nuevo refleja el límite inicial actualizado.
- [ ] Se rechaza base > tope y valores inválidos (400).
- [ ] El escalón por nivel sigue siendo 25.
- [ ] `npm run lint` (backend + frontend), build y tests pasan.

## 5. Commits

- `ba43948` — `feat(super): tarifas de envío y límites de reputación configurables`.
