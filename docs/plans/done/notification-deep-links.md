# Enlaces directos en notificaciones (email + WhatsApp)

> **Estado:** Implementado — commit `34a98db`

## Contexto

Los correos y WhatsApp de notificación (pedidos, solicitud de repartidor, suspensiones,
devoluciones) no incluyen ningún enlace a la plataforma. El destinatario recibe el aviso
pero debe abrir la app y navegar manualmente hasta la pantalla donde puede revisar/actuar
la situación. El único enlace existente hoy es el de verificación de cuenta
(`backend/helpers/notifications.js`).

Ejemplo motivador: al super admin le llega "X quiere ser repartidor" y necesita un clic
para abrir la solicitud dentro de la plataforma.

## Decisiones

- **Alcance:** todas las notificaciones existentes (pedidos, repartidor, suspensiones).
- **Canales:** email y WhatsApp.
- **Precisión:** el enlace prefiltra/abre la vista correspondiente; para pedidos de
  admin/super se **resalta y desplaza** la tarjeta del pedido dentro de la lista
  (no se crean páginas de detalle nuevas).
- **Sesión:** si no hay sesión activa, `RoleRoute` conserva el destino para que tras el
  login se llegue a la pantalla del enlace.
- **Dominio:** los enlaces usan `APP_URL` (prod = `https://delivery.aytencargo.com`), no
  `aytencargo.com` (que sirve la landing de marca).

## Mapa de enlaces

| Evento | Destinatario | Enlace |
|---|---|---|
| `order_created` | cliente | `/mis-ordenes/:id` |
| `order_created` | admin negocio | `/admin/:businessId/ordenes?order=:id` |
| `order_created` | super | `/super/ordenes?order=:id` |
| `order_status_changed` | cliente | `/mis-ordenes/:id` |
| `order_status_changed` (staff) | admin/super | `/admin/:businessId/ordenes?order=:id` o `/super/ordenes?order=:id` |
| `order_modified` | admin/super | igual que pedidos staff |
| `order_available` | repartidor | `/repartidor/disponibles` |
| `driver_request` | super | `/super/usuarios?view=requests&q=:phone` |
| `driver_blocked` | repartidor | `/repartidor/reputacion` |
| `customer_suspended` | cliente | `/cuenta` |
| `driver_return_failed` | repartidor | `/repartidor/devoluciones` |

## Cambios

### Backend

- Nuevo `backend/helpers/appLinks.js`: única fuente de URLs (`appUrl()` normaliza
  trailing slash; enlaces por rol/evento).
- `backend/src/services/notificationService.js`:
  - `sendEmail` acepta `link`/`linkLabel`: agrega el URL al `text` y genera HTML con
    botón (estilo del correo de verificación).
  - `sendWhatsApp` acepta `link`: concatena `\n\n${link}`.
  - Cada `notify*` calcula el enlace por destinatario y lo pasa en su `entry`.
  - `persist` conserva `body` sin el enlace (auditoría).
- `backend/src/services/suspensionNotifications.js`: link en `customer_suspended` y
  `driver_return_failed`.

### Frontend

- `frontend/src/components/RoleRoute.jsx`: redirige a login guardando
  `state.from = pathname + search`.
- `frontend/src/pages/super/UsersPage.jsx`: inicializa `search` y `view` desde
  `useSearchParams` (`q`, `view`).
- `frontend/src/hooks/useHighlightOrder.js`: hook compartido que hace `scrollIntoView` y
  resalta la tarjeta del pedido cuando llega por `?order=`.
- `frontend/src/pages/admin/OrdersPage.jsx` y `frontend/src/pages/super/OrdersPage.jsx`:
  leen `?order=`, agregan `id="order-<id>"` a cada `li` y usan el hook.

## Tests

- `backend/tests/unit/appLinks.test.js`: URLs correctas, encoding y trailing slash.
- `backend/tests/unit/email.test.js`: el `link` se agrega a `text` y aparece en el `html`.

## Criterios de aceptación

- Un clic desde correo/WhatsApp abre la pantalla correcta según el rol.
- Solicitud de repartidor abre `/super/usuarios` con pestaña "Solicitudes" y búsqueda
  prellenada.
- Pedidos de admin/super resaltan y desplazan al pedido del aviso.
- Sin sesión, tras login se llega a la pantalla del enlace.
- Sin SMTP/Twilio, el comportamiento actual (skip + registro en `notifications`) no cambia.

## Pendiente / fuera de alcance

- Páginas de detalle dedicadas para pedidos de admin/super (se descartó a favor del
  resaltado en lista).
