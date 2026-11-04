# Plan: chat interno por pedido y solicitud

> **Estado:** Implementado — chat interno por pedido y solicitud (ver historial de git).

## 1. Contexto

Los clientes y los negocios se comunican por WhatsApp. Se necesita un chat dentro de la app
para pedidos del carrito y solicitudes del cuadro “¿Qué vas a llevar?”, donde el cliente, el
admin del negocio y el super admin puedan responder en el mismo hilo.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Pedidos del carrito y solicitudes de pedido libre |
| D2 | Participantes | Cliente, admin del negocio y super admin; chat bidireccional |
| D3 | Hilos | Uno por pedido y uno por solicitud |
| D4 | Mensajes | Solo texto, 1–1000 caracteres |
| D5 | Vigencia | Solo mientras el pedido/solicitud esté activo; cerrado = lectura |
| D6 | No leídos | Badge por pedido/solicitud y total en navegación |
| D7 | Bandejas | `/mensajes`, `/admin/:businessId/mensajes` y `/super/mensajes` |
| D8 | WhatsApp | Se conserva como opción secundaria |
| D9 | Tiempo real | SSE `chat_message` |
| D10 | Solicitudes existentes | Backfill del mensaje original en la migración |

## 3. Modelo de datos

- `chat_threads`: `thread_type`, `reference_id`, `business_id`, `customer_id`, timestamps y
  `UNIQUE (thread_type, reference_id)`.
- `chat_messages`: `thread_id`, `sender_uid`, `sender_role`, `body`, `created_at`.
- `chat_reads`: `thread_id`, `user_id`, `last_read_at`.

Migración `chat.sql` + backfill de `order_requests`.

## 4. Backend

- `chatRepository.js`, `chatService.js` y `routes/chat.js`.
- Endpoints: resolver/crear hilo, mensajes, envío, marcar leído, inbox y no leídos.
- Acceso por cliente dueño, admin del negocio o super admin.
- Bloqueo de envío con `chat_closed` cuando el pedido/solicitud no está activo.
- Publicación SSE a `super`, `business:{id}` y `user:{uid}`.
- `orderRequestService.create` siembra el hilo y el mensaje original.

## 5. Frontend

- `chatService`, `useChatUnread`, `ChatButton`, `ChatThreadModal` y `ChatInbox`.
- Bandejas y rutas para cliente, admin y super admin.
- Chat en tarjetas/detalles de pedidos y en tarjetas de solicitudes.
- Badges en drawer, tab del negocio y sidebar/tabs del super admin.
- `useOrderEvents` invalida `["chat"]` con `chat_message`.

## 6. Criterios de aceptación

- [x] Cliente, negocio y super admin pueden conversar en el mismo hilo.
- [x] Funciona en pedidos y en solicitudes del cuadro de texto.
- [x] La solicitud muestra su mensaje original como primer mensaje.
- [x] Se ven no leídos por hilo y totales en la navegación.
- [x] El chat se cierra al terminar/cancelar el pedido o atender/cancelar la solicitud.
- [x] Usuarios ajenos y admins de otro negocio reciben 403.
- [x] WhatsApp sigue disponible.
- [x] SSE actualiza hilos, bandejas y badges.

## 7. Verificación

- `./scripts/run-all-tests.sh unit`: 55 suites / 405 tests backend; 13 tests frontend.
- Lint backend/frontend, build y health checks correctos.
