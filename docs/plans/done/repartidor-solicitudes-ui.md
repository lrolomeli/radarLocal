# Plan: panel de solicitudes y entregas del repartidor

> **Estado:** Implementado — tab Solicitudes, header compacto y detalle en bottom sheet (commit `12ce780`).

## Contexto

El repartidor trabaja en la calle y necesita una interfaz directa: recibir solicitudes del
cliente, aceptar o declinar, y abrir el detalle completo de una entrega aceptada sin navegar
por pantallas largas.

Antes, el panel abría en **Disponibles** con el pool de pedidos y el header mostraba etiquetas
de disponibilidad y nivel. El cliente ya elige repartidor por reputación y precio, por lo que
el pool dejó de tener sentido para el repartidor.

## Decisiones

- **Disponibles** desaparece y se reemplaza por **Solicitudes**.
- Solicitudes solo muestra pedidos donde `requested_driver_id = uid`.
- Los pedidos sin asignar ya no se notifican ni se muestran a repartidores; quedan para el
  super admin.
- Rechazar una solicitud no penaliza reputación.
- Al aceptar, el pedido pasa a **Mi entrega**.
- El detalle de una entrega se abre en un **bottom sheet**.
- Header: estrella + número de nivel y botón circular de encendido; sin etiquetas.
- El toggle de disponibilidad también vive en Solicitudes.
- El tab Solicitudes muestra una burbuja con el número de solicitudes pendientes.

## Backend

- Nuevo `GET /api/driver/orders/requests`: solo solicitudes directas, no expiradas, con
  `offer_expires_at`, distancias, envío y ganancia estimada.
- `driverService.listRequests` comparte la construcción de resúmenes con `listAvailable`.
- Al crear un pedido sin repartidor: envío `$0`, sin aviso al pool y alerta al super admin.
- Rechazo, timeout o liberación: el pedido vuelve a sin asignar, envío `$0`, aviso al cliente
  y alerta al super admin; no se notifica a repartidores.
- Se elimina `notifyDriversInZone` del flujo activo.
- Se conserva el endpoint `available` por compatibilidad, pero el frontend no lo usa.

### Modularización

Para eliminar warnings de `max-lines`:

- `driverService.js` queda como fachada.
- `driverProfileService.js`: perfil, disponibilidad, zona y precios.
- `driverRequestService.js`: solicitudes y disponibles.
- `driverDeliveryService.js`: aceptar, rechazar, liberar, avanzar y entregar.
- `driverExpiryService.js`: expiración de ofertas y pedidos estancados.
- `driverShared.js`: constantes y helpers compartidos.
- `orderCheckoutService.js`: `validateAndPrice` y repartidores disponibles para checkout.
- `driverNotificationService.js`: notificaciones del repartidor.

## Frontend

- Tab Solicitudes (`/repartidor/solicitudes`), con redirección desde `/repartidor/disponibles`.
- Badge de solicitudes y badge de entregas activas.
- Header compacto con `Power` verde/rojo.
- `RequestsPage.jsx`:
  - toggle de disponibilidad,
  - avisos de zona/bloqueo/capacidad,
  - tarjetas de solicitud con cuenta regresiva,
  - aceptar y declinar.
- `DriverDeliverySummaryCard.jsx` para la lista de Mi entrega.
- `DriverDeliverySheet.jsx` con `DriverOrderCard` y acciones por estado.
- `ActivePage` agrupa por negocio, conserva recolección en lote y abre el sheet al tocar una
  entrega.
- `useOrderEvents` invalida `["driver","requests"]`.

## Pruebas

- Solicitudes solo devuelve pedidos dirigidos al repartidor.
- Pedidos sin asignar no aparecen en solicitudes.
- Solo el repartidor elegido recibe notificación.
- Rechazo devuelve el pedido a sin asignar sin penalizar.
- Expiración retira la solicitud y deja envío `$0`.
- Flujo de aceptación, recálculo y entrega sigue funcionando.
- Backend y frontend lint sin warnings, build y Jest completos.

## Criterios de aceptación

- El panel abre en Solicitudes.
- No existe el tab Disponibles.
- El header solo muestra estrella, nivel y botón de encendido.
- La burbuja de Solicitudes refleja pedidos pendientes.
- Aceptar mueve el pedido a Mi entrega.
- El detalle de la entrega se abre en bottom sheet con mapas, contacto, productos y acciones.
- Los pedidos sin asignar no se muestran ni notifican a repartidores.
