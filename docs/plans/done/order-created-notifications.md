# Plan: notificaciones al crear un pedido

> **Estado:** Implementado — commit `eb43e13` (repo `ecomdelivery`).

## 1. Contexto

Al crear un pedido, `notifyOrderCreated` (`notificationService.js`) notificaba al cliente por **email + WhatsApp** y a los admins del negocio y super admins **solo por WhatsApp**. Se quiere: confirmar al cliente **solo por correo** y avisar a los **admins del negocio por correo + WhatsApp**.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Cliente (confirmación) | Solo correo, sin WhatsApp |
| D2 | Admins del negocio | Correo + WhatsApp |
| D3 | Super admins | Se mantienen solo con WhatsApp |
| D4 | Cambios de estado posteriores | Sin cambios (el cliente sigue recibiendo email + WhatsApp) |

## 3. Cambios

- **Backend**: `src/services/notificationService.js` → `notifyOrderCreated` (cliente solo email; staff `business` con email + WhatsApp; `super` solo WhatsApp). Se reutiliza `orderText` para el correo al negocio.
- **Tests**: `tests/integration/orders.test.js` → cliente 1 notificación (email); negocio email+WhatsApp; super WhatsApp.
- **Docs**: `docs/rules/backend-rules.md`.

## 4. Criterios de aceptación

- [x] El cliente recibe una sola notificación (correo) al crear el pedido.
- [x] Los admins del negocio reciben correo y WhatsApp.
- [x] Los super admins reciben solo WhatsApp.
- [x] Los cambios de estado (aceptado/entregado/no surtido) no cambian.
- [x] `./scripts/run-all-tests.sh unit` pasa.
