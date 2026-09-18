# Plan: solicitud para ser repartidor

> **Estado:** Implementado — commit `2b00a7a` (repo `ecomdelivery`).

## 1. Contexto

El botón "Quiero ser repartidor" solo devolvía un deep link de WhatsApp y no guardaba nada. Se requiere un flujo de solicitud: marcar al usuario, notificar al super admin y permitir revisarla desde el panel.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Almacenamiento | Columnas en `users`: `driver_requested` + `driver_requested_at` |
| D2 | WhatsApp al solicitar | Se quita; solo se muestra el mensaje |
| D3 | Revisión | Filtro "Solicitudes (N)" en `/super/usuarios` |
| D4 | Notificación | Email + WhatsApp (super admins) + SSE `driver_request` al canal `super` |
| D5 | Mi cuenta | Sin enlace al panel repartidor; botón se deshabilita tras enviar ("Ya se ha enviado tu solicitud para ser repartidor") |

## 3. Cambios

- Migración `users-driver-request.sql` + `setup.js`.
- `userRepository` (`setDriverRequested`, campos en `listAll`), `authService` (`getMe`/`login`).
- `notificationService.notifyDriverRequest` (+ `persist` con `order_id IS NOT DISTINCT FROM`).
- `routes/profile.js` (`become-driver`), `superUserService` (`dismissDriverRequest`, `makeDriver`), `routes/super/users.js`.
- `driverService`/`superUserService`; `AccountPage`; `UsersPage`; `useOrderEvents`.

## 4. Criterios de aceptación

- [x] Solicitar activa el flag, notifica a super admins y responde el mensaje; es idempotente.
- [x] El super admin ve las solicitudes y puede activar o descartar.
- [x] "Mi cuenta" no enlaza al panel del repartidor y muestra el botón deshabilitado tras solicitar.
- [x] `makeDriver` limpia la solicitud.
- [x] `npm run lint`, `npm run build` y la batería pasan.
