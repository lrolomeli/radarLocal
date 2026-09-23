# Plan: correo a repartidores por pedidos disponibles

> **Estado:** Implementado — commit `dc6a4ae` (repo `ecomdelivery`).

## 1. Contexto

Al crear un pedido (`orderService.create`) o al liberarlo (`driverService.releaseOrder`) se llama `notifyDriversInZone`, que solo publicaba el evento SSE `order_available` a `driver:<uid>`. No había correo, y `driverRepository.listNotifiable` no traía email.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Canal | Solo correo (el SSE se mantiene) |
| D2 | Cuándo | Creación y liberación del pedido |
| D3 | Destinatarios | Repartidores activos y disponibles dentro del radio (mismos que el SSE) |
| D4 | Contenido | Negocio, artículos, total y link a la app |
| D5 | Fallos | Envuelto en `safeNotify` para no romper la creación del pedido |

## 3. Cambios

- `driverRepository.listNotifiable`: `JOIN users` → `email, first_name`.
- `notificationService.notifyDriversOrderAvailable(db, order, drivers)`: entries `email`/`role: driver`, `event: "order_available"`.
- `driverService.notifyDriversInZone`: recolecta los drivers en radio y envía el correo vía `safeNotify`.
- Tests en `driver-accept.test.js` (en zona / fuera de zona).
- Docs: `backend-rules.md`, `file-inventory.md`.

## 4. Criterios de aceptación

- [x] Al publicarse un pedido, los repartidores en zona reciben correo (`event='order_available'`).
- [x] Un repartidor fuera de zona no recibe correo.
- [x] Un fallo de correo no rompe la creación del pedido.
- [x] `./scripts/run-all-tests.sh unit` pasa.
