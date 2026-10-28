# Plan: Pedidos como vista principal y notificaciones de venta directa

> **Estado:** Implementado — commit `78acc0c`

## Contexto

El panel del negocio abre en Productos, aunque la operación diaria empieza en Pedidos.
Además, los pedidos nuevos de venta directa no tienen una señal visual fuera de la lista.

## Decisiones

- Pedidos pasa a ser la primera tab y la vista por defecto.
- Productos queda como segunda tab.
- El punto rojo y el borde animado aplican solo a pedidos de venta directa
  (`fulfillment_channel = store`) en estado `pending`.
- El contador se consulta con un endpoint ligero y se refresca por SSE.
- La animación reutiliza `animate-breathe-border` y respeta `prefers-reduced-motion`.

## Cambios

### Navegación

- Reordenar `TABS` en `AdminLayout.jsx`: Pedidos, Productos, Lista, Orden, Tienda,
  Marca, Horarios, Ubicación, URL y Envíos.
- Redirigir `/admin/:businessId` a `/admin/:businessId/pedidos`.
- Mantener `/admin/:businessId/ordenes` como redirect a `/pedidos`, conservando `?order=` para los enlaces de notificaciones.
- Actualizar el fallback y el selector de negocios del panel y `MyBusinessesPage`.
- El enlace «Catálogo» del super admin se mantiene apuntando a Productos.

### Notificación

- `GET /admin/businesses/:id/orders/pending-store-count` devuelve
  `{ count }` para pedidos `pending` con canal `store`.
- `orderRepository.countForBusiness` implementa el conteo.
- `AdminLayout` consulta el contador y refresca por SSE con `useOrderEvents`.
- El icono de Pedidos muestra un punto rojo cuando `count > 0`.
- Si Pedidos no está visible en la página actual del carrusel, el punto también
  aparece en la flecha izquierda.

### Borde animado

- `OrderCard` acepta `highlight` y aplica `animate-breathe-border`.
- `OrdersPage` marca como destacados los pedidos `pending` de canal `store`.

## Criterios de aceptación

- Entrar a `/admin/:businessId` abre Pedidos.
- La primera página del carrusel muestra Pedidos, Productos y Lista.
- Un pedido nuevo de venta directa activa el punto rojo y el borde animado.
- Aceptar, entregar o marcar como no surtido el pedido quita la señal.
- Los pedidos de Aytencargo no activan la notificación.
- Lint y build del frontend pasan.
