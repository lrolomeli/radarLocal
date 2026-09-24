# Plan: puntos negativos, reporte de fraude, devoluciones y suspensiones

> **Estado:** Implementado — commit `afae154`.

## 1. Contexto

La reputación positiva (nivel → límite de compra) ya existe. Se quiere un sistema de **puntos negativos separados** que suspendan la cuenta, originados por **reportes de fraude del repartidor** con evidencia, con **devolución obligatoria en oficinas de Aytencargo** para que el cliente sea sancionado y el repartidor reciba su pago. El concepto completo se documenta en `docs/specs/reputation.md`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Saldos | Positivos y negativos **independientes**; no se restan |
| D2 | Suspensión | 1 punto → 1 semana; ≥2 → permanente; **definitiva e irrevocable** |
| D3 | Origen | Solo el **repartidor** reporta fraude en `arrived`, con descripción + capturas |
| D4 | Pedido reportado | Pasa a `unfulfilled`; el **stock NO se restaura** |
| D5 | Desenlace | Tarea de devolución (`fraud_reports`); código = `orders.delivery_code` que se entrega en oficinas |
| D6 | Al completar | Sanciona al cliente y paga al repartidor (`delivery_fee` + `commission_share%` + 1 punto) |
| D7 | Sin devolver | Timeout `driver_return_timeout_days` (default 3, expiración lazy) → sin pago, sin sanción al cliente y **−1 punto + bloqueo en 0** al repartidor |
| D8 | Historial | `fraud_reports` nunca se borra; el punto es **irrevocable** (sin revocación) |
| D9 | Enforcement | Permite login y `/me`; bloquea `quote`/`create`/`update`; permite leer y cancelar |
| D10 | Notificación | Correo al cliente al suspenderse y al repartidor si no devuelve |

## 3. Cambios

- **Backend**
  - `db/migrations/fraud-reports.sql` (+ `db/setup.js`): tabla `fraud_reports`, columnas de suspensión en `users`, setting `driver_return_timeout_days`.
  - `repositories/fraudReportRepository.js` (nuevo), `services/fraudReportService.js` (nuevo), `services/suspension.js` (nuevo), `services/suspensionNotifications.js` (nuevo).
  - `userRepository.setSuspension`, `settingsRepository` default, `driverService.penalizeDriver`.
  - `routes/driver.js`: `report-fraud` (multipart), `GET /driver/fraud-reports`, `complete`.
  - `authService` (permitir login y exponer suspensión en `/me`), `routes/auth.js` (permitir `/me`), `middleware/auth.js` (evaluar `suspended_until`), `orderService` (defensa bajo lock), `routes/orders.js` (bloquear solo quote/create/update).
- **Frontend**
  - `AccountPage.jsx`: barra roja con la consecuencia.
  - `components/driver/FraudReportModal.jsx` (nuevo), `pages/driver/ReturnsPage.jsx` (nuevo), `DriverLayout`/`App.jsx`, `driverService` + `upload.js` (multi-archivo).
- **Docs**: `docs/specs/reputation.md` (nuevo), `AGENTS.md`, `rules/backend-rules.md`, `rules/design-rules.md`, `file-inventory.md`, `plans/README.md`.

## 4. Criterios de aceptación

- [x] Reporte solo por el repartidor asignado y solo en `arrived`, con descripción y ≥1 imagen.
- [x] El pedido pasa a `unfulfilled` sin restaurar stock; el cliente no se sanciona todavía.
- [x] Completar con el `delivery_code` sanciona al cliente (1 semana) y paga/puntúa al repartidor.
- [x] El segundo punto genera suspensión permanente (definitiva e irrevocable).
- [x] El timeout deja el reporte `failed`, sin pago ni sanción al cliente, y penaliza al repartidor.
- [x] Login y `/me` permitidos al suspendido; crear/modificar/cotizar bloqueado.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (21 suites, 151 tests).
