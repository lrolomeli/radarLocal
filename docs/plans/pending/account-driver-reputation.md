# Plan: reputación en Mi cuenta y panel del repartidor

> **Estado:** En implementación.

## 1. Contexto

La reputación del cliente y la del repartidor se calculan y persisten, pero no se muestran de forma clara: `AccountPage` no muestra la reputación del cliente y el panel del repartidor solo tiene un "Nivel N" compacto en el encabezado. Se quiere:

- En **Mi cuenta**, mostrar la reputación del cliente: estrellas, nombre de nivel, puntos (con aviso si son negativos), puntos que faltan para el siguiente nivel y límite de compra.
- En el **panel del repartidor**, una nueva pestaña "Reputación" con nivel (de 11), puntos, ganancia máxima por entrega y estado de bloqueo.

Datos ya disponibles: cliente en `GET /me` (`reputation`) y repartidor en `GET /driver/me`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Reputación del repartidor | Nueva pestaña "Reputación" en el panel (`/repartidor/reputacion`) |
| D2 | Tarjeta cliente | Estrellas + nivel, puntos (aviso si negativos), puntos al siguiente nivel y límite *(revisado en `reputation-level-curve.md`: nivel + barra de progreso con puntos y límite, sin estrellas)* |
| D3 | Tarjeta repartidor | Nivel (de 11), puntos, ganancia máxima por entrega y bloqueo |
| D4 | Progreso al siguiente nivel | Campo nuevo en `/me` (`points_to_next_level`, `next_level_points`, `points_per_level`) con `reputationProgress` *(revisado en `reputation-level-curve.md`: `points_per_level` → `level_floor`)* |
| D5 | Estrellas | Componente compartido `ui/ReputationStars` (nivel numérico es el dato principal cuando supera 5) |

## 3. Cambios

- **Backend**
  - `helpers/reputation.js`: `reputationProgress(points, config)`.
  - `services/authService.js`: `buildReputation` incluye `points_per_level`, `next_level_points`, `points_to_next_level`.
  - `tests/unit/reputation.test.js`: casos del helper.
- **Frontend**
  - `ui/ReputationStars.jsx` (nuevo): estrellas + `levelName`; lo usa `ReputationLimitModal` (se quitan duplicados).
  - `pages/AccountPage.jsx`: tarjeta de reputación.
  - `pages/driver/ReputationPage.jsx` (nuevo) + pestaña en `DriverLayout.jsx` + ruta en `App.jsx`.
- **Docs**: este plan, `plans/README.md`, `file-inventory.md`, `rules/design-rules.md`, `rules/backend-rules.md`.

## 4. Criterios de aceptación

- [x] Mi cuenta muestra estrellas, nivel, puntos (aviso si negativos), puntos al siguiente nivel y límite. *(Revisado: la tarjeta ahora muestra nivel + barra de progreso con puntos y límite, sin estrellas — ver `reputation-level-curve.md`.)*
- [x] El panel del repartidor tiene la pestaña "Reputación" con nivel/11, puntos, ganancia máxima y bloqueo.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (18 suites, 135 tests)
- Pendiente: prueba manual.
