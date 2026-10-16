# Plan: alertas inmediatas por Telegram

> **Estado:** Implementado — commit `3124495` (repo `ecomdelivery`).

## 1. Contexto

El operador (super admin de Aytencargo) necesita enterarse **al instante** de eventos
operativos y poder saltar directo a la app. Hoy las notificaciones viven en
`notificationService.js` (canales `email`/`whatsapp`) y se auditan en la tabla
`notifications`; no existe Telegram. No hay flujo de "solicitar abrir negocio" (los
negocios los crea el super admin), así que ese evento se omite.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Destino | Un grupo/chat del operador vía `TELEGRAM_CHAT_ID` (admite varios separados por coma) |
| D2 | Integración | Canal `telegram` en `dispatch` + `sendTelegram` (fetch nativo, sin dependencias) |
| D3 | Config | Por variables de entorno al desplegar (`.env` + `docker-compose.yml`) |
| D4 | Sin config | No se generan entradas (`superTelegramEntries` devuelve `[]`); nunca rompe el flujo |
| D5 | Eventos | Pedido nuevo, cancelación por cliente, solicitud de repartidor, fraude reportado, pedido sin repartidor en zona, pedido liberado por inactividad, devolución fallida, cliente suspendido, pedido no surtido y pedido pendiente > X min |
| D6 | "Pendiente > X min" | Scheduler en el proceso **primary** (evita duplicados en cluster); umbral `ORDER_PENDING_ALERT_MINUTES` (default 10, `0` desactiva) e idempotencia con `orders.alerted_pending_at` |
| D7 | Auditoría | Canal `telegram` en la tabla `notifications` |

## 3. Cambios

### Backend
- **`helpers/telegram.js`** (nuevo): `isTelegramConfigured`, `telegramChatIds`, `sendTelegram`
  (Bot API, `parse_mode: "HTML"`, timeout, no loguea el token) y `superTelegramEntries`
  (entrada de auditoría para el canal `telegram`).
- **`src/services/notificationService.js`**: `dispatch` enruta el canal `telegram`.
- **`src/services/superAlerts.js`** (nuevo): mensajes cortos + enlace para los 10 eventos
  del operador; reutiliza `dispatch` y `helpers/appLinks.js`.
- **`src/services/suspensionNotifications.js`**: alta/baja de cuenta del cliente y devolución
  fallida también avisan al grupo.
- **`src/services/driverService.js`**: `notifyDriversInZone` avisa si no hay repartidor en
  zona; `expireStalledOrders` avisa al liberar un pedido.
- **`src/services/fraudReportService.js`**: avisa al reportar fraude.
- **`src/services/orderService.js`**: avisa al crear, cancelar (por cliente) y no surtir.
- **`src/services/orderAlerts.js`** (nuevo): `alertUnacceptedOrders` (pedidos pendientes sin
  aceptar más del umbral).
- **`src/boot/worker.js`** (`runPrimary`): scheduler cada 60 s para `alertUnacceptedOrders`.
- **`helpers/appLinks.js`**: `superCustomerLink` (usuario por teléfono/correo).
- **`db/migrations/order-pending-alert.sql`** + registro en `db/setup.js`:
  `orders.alerted_pending_at`.

### Config / despliegue
- `.env.example` y `docker-compose.yml` (`backend → environment`): `TELEGRAM_BOT_TOKEN`,
  `TELEGRAM_CHAT_ID`, `TELEGRAM_DISABLED`, `ORDER_PENDING_ALERT_MINUTES`.

### Tests
- `tests/unit/telegram.test.js` (nuevo) y `tests/unit/appLinks.test.js` (`superCustomerLink`).
- `tests/integration/telegram-alerts.test.js` (nuevo): canal `telegram` en pedido nuevo,
  cancelación, solicitud de repartidor y `alertUnacceptedOrders`.
- `tests/helpers/env.js`: Telegram desconfigurado y scheduler apagado.

### Documentación
- `docs/rules/backend-rules.md` (sección Notificaciones), `docs/file-inventory.md`,
  `README.md`, `docs/commands.md` y `docs/plans/README.md`.

## 4. Criterios de aceptación

- [ ] Con `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, los 10 eventos envían mensaje corto con enlace al grupo.
- [ ] Sin config, no se generan entradas `telegram` ni falla la app; el flujo HTTP del pedido no se bloquea.
- [ ] El scheduler corre solo en el primary y la alerta de "pendiente > X min" es idempotente.
- [ ] `npm run lint` (0 warnings) y la batería de tests pasan.

## 5. Nota operativa

El bot (creado en **@BotFather**) debe estar **añadido al grupo**; el `chat_id` se obtiene
p. ej. con `getUpdates`. El token es secreto y se define solo en `.env`.
