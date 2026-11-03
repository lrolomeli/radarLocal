# Solicitudes de pedido libre

> **Estado:** Implementado — commit `7ea2991`

## Contexto

Los negocios sin productos (o con un catálogo incompleto) no pueden recibir pedidos desde la
plataforma: el checkout exige productos, precios, dirección, reparto y comisión. El cliente solo
puede escribir por WhatsApp, fuera de la app.

Se necesita que cualquier usuario **logueado** pueda enviar una solicitud de texto libre a
cualquier negocio, incluso si no tiene productos. La solicitud aparece en la bandeja del negocio y
del super admin para despacharla manualmente. Por ahora la resolución (costos, entrega y
confirmación) se hace por WhatsApp desde el número oficial **3328923965**.

## Decisiones

- **Entidad separada** `order_requests`. No se reutiliza `orders`: no hay productos, precios,
  stock, reparto, comisión, reputación ni analítica de GMV.
- **Solo usuarios logueados**. El formulario captura únicamente el texto; el teléfono se toma de
  la cuenta (`users.phone`). Los invitados solo ven el CTA de WhatsApp.
- **Formulario en todos los negocios**, con o sin productos. Se conserva el enlace de WhatsApp.
- **Estados:** `pending` → `attended` / `cancelled`, con nota interna y botón de WhatsApp al
  cliente.
- **Avisos:** SSE en vivo, correo + WhatsApp a los admins del negocio y WhatsApp + Telegram al
  super admin. Sin WhatsApp automático al cliente en esta fase.
- **Cliente:** ve sus solicitudes en una tab **Solicitudes** dentro de “Mis pedidos”.
- **Límites:** 1000 caracteres y máximo 5 solicitudes por hora por usuario.
- **Número oficial:** `3328923965` → `wa.me/523328923965`; se muestra como `33 2892 3965`.

## Criterios de aceptación

- [ ] Un usuario logueado puede enviar una solicitud de texto libre desde la página de cualquier
      negocio, tenga o no productos.
- [ ] Un invitado no puede enviar; ve el aviso para iniciar sesión y el CTA de WhatsApp.
- [ ] Al confirmar, el cliente ve el mensaje de que recibirá respuesta por WhatsApp desde el
      número oficial 3328923965.
- [ ] La solicitud aparece en la bandeja del negocio (solo sus solicitudes) y del super admin
      (todas), con badge de pendientes.
- [ ] Negocio y super admin pueden marcarla como atendida o cancelada y dejar nota interna.
- [ ] El cliente ve sus solicitudes y su estado en “Mis pedidos → Solicitudes”.
- [ ] Se respetan los límites de 1000 caracteres y 5 solicitudes/hora.
- [ ] No se alteran pedidos, comisiones, reparto, reputación ni métricas existentes.
- [ ] `npm run lint` y la batería de pruebas pasan.

## Archivos

### Backend
- `db/migrations/order-requests.sql` + registro en `db/setup.js`.
- `src/repositories/orderRequestRepository.js`.
- `src/services/orderRequestService.js`.
- `routes/orderRequests.js`, `routes/admin/orderRequests.js`, `routes/super/orderRequests.js`.
- `middleware/rateLimiter.js` (limiter de solicitudes).
- `helpers/appLinks.js`, `src/services/notificationService.js`, `src/services/superAlerts.js`.

### Frontend
- `services/orderRequestService.js`.
- `components/storefront/OrderRequestForm.jsx`,
  `components/storefront/OrderRequestConfirmationModal.jsx`,
  `components/orders/OrderRequestCard.jsx`.
- `pages/BusinessPage.jsx`, `components/storefront/CatalogRequestNotice.jsx`.
- `pages/admin/RequestsPage.jsx`, `pages/admin/AdminLayout.jsx`.
- `pages/super/RequestsPage.jsx`, `pages/super/SuperLayout.jsx`,
  `components/super/SuperSidebar.jsx`.
- `pages/MyOrdersPage.jsx`, `hooks/useOrderEvents.js`, `App.jsx`, `config.js`.

### Documentación
- `docs/file-inventory.md`, `docs/rules/backend-rules.md`, `docs/rules/design-rules.md`,
  `docs/api-contract/order-requests.md`, `README.md`, `docs/plans/README.md`.

## Resultado

- Backend: 393/393 pruebas; `npm run lint` sin warnings.
- Frontend: 13/13 pruebas; `npm run lint` y `npm run build` sin warnings.
- Pendiente: commit y mover este plan a `done/` con el SHA.
