# Plan: contacto del repartidor para el cliente

> **Estado:** Implementado — commit `def15c8` (repo `ecomdelivery`).

## 1. Contexto

El repartidor ya ve el nombre y teléfono del cliente con llamar/WhatsApp en su pedido activo (`driver/ActivePage.jsx`, `client_phone`). Se quiere lo simétrico: que el cliente pueda contactar al repartidor **mientras el pedido está en curso**, en "Mis pedidos" y en el detalle. En la home (card de seguimiento) el repartidor **no** se muestra.

El backend exponía `client_phone` pero no el teléfono del repartidor; `users.phone` es `NOT NULL`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Exposición | `driver_phone` solo con el pedido en curso (`accepted`, `at_store`, `on_the_way`, `arrived`) |
| D2 | Endpoints | Solo `GET /orders/mine` y `GET /orders/:id` (cliente) lo incluyen; SSE, admin, super y driver lo omiten |
| D3 | Acciones | Número visible + `tel:` y `wa.me/52…` (espejo del repartidor) |
| D4 | Ubicación | "Mis pedidos" (`OrderCard`) y detalle; el `OrderTrackingCard` de la home no muestra repartidor |
| D5 | Detalle | El checkpoint (stepper + nota) vive dentro de `OrderCard` (`showProgress`), debajo del código de entrega; sin card de seguimiento aparte |

## 3. Cambios

- **Backend**: `orderRepository.js` (`d.phone AS driver_phone`); `orderEvents.js` (`serializeOrder` con `includeDriverPhone`, borra el campo salvo activo); `orderService.js` (`listMine`/`getOrder` lo piden).
- **Frontend**: nuevo `components/orders/OrderProgress.jsx` (stepper + nota); `OrderTrackingCard` lo usa y pierde repartidor/`showCode`; `OrderCard` gana `showProgress` y `showDriver` con teléfono; `OrderDetailPage` usa `OrderCard showProgress`; `MyOrdersPage` agrega `showDriver`.
- **Tests**: `orders.test.js` verifica `driver_phone` presente en curso y ausente en `delivered`.
- **Docs**: `design-rules.md`, `file-inventory.md`, `backend-rules.md`.

## 4. Criterios de aceptación

- [x] `GET /orders/mine` y `GET /orders/:id` incluyen `driver_phone` solo con el pedido en curso.
- [x] SSE, admin, super y driver no reciben `driver_phone`.
- [x] "Mis pedidos" y detalle muestran nombre + teléfono con llamar/WhatsApp cuando está en curso.
- [x] La home no muestra al repartidor en el card de seguimiento.
- [x] El detalle muestra el checkpoint (stepper + nota) dentro de `OrderCard`, debajo del código de entrega.
- [x] `./scripts/run-all-tests.sh unit` pasa.
