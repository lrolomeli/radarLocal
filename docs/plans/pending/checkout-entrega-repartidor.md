# Plan: paso de entrega con selección de repartidor y checkout como resumen

> **Estado:** Implementado — pendiente de commit.

## 1. Contexto

Hoy `CartPage` navega directo a `CheckoutPage`, donde se eligen dirección, modalidad
(tienda/Aytencargo), repartidor, pago, cupón y se muestra el resumen. Se quiere separar la
experiencia:

`/carrito` → `/carrito/entrega` → `/carrito/checkout`

- El paso de entrega elige modalidad y repartidor, o autoasignación.
- El checkout queda como resumen; solo conserva edición de ubicación y cupón.
- La autoasignación consiste en enviar la solicitud a un repartidor compatible cuando
  habilita su disponibilidad, o al mejor disponible si la orden se crea con esa modalidad.

## 2. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Paso intermedio | Modalidad + repartidor. Dirección solo como contexto. |
| D2 | Checkout | Solo lectura salvo ubicación y cupón. |
| D3 | Dirección del paso | Dirección activa por defecto, preferentemente con pin. |
| D4 | Persistencia | Contexto React + `sessionStorage` (`ecd_checkout_draft`). |
| D5 | Sin repartidores | Opción de autoasignación disponible. |
| D6 | Autoasignación | `orders.auto_assign`; oferta al repartidor que se activa y cubre el pedido. |
| D7 | Varios repartidores | Al crear se ofrece al mejor disponible; al activarse uno se le ofrece el autoasignable más antiguo que cubra. |
| D8 | Rechazo/timeout | La orden vuelve al pool abierto; cualquier disponible puede tomarla. |
| D9 | Envío en auto | Se muestra “Por asignar” hasta que un repartidor acepte. |
| D10 | Ruta | `/carrito/entrega`, header “Entrega”. |

## 3. Backend

- Migración `db/migrations/order-auto-assign.sql`: `orders.auto_assign BOOLEAN NOT NULL DEFAULT false`
  e índice parcial para pendientes autoasignables. Registrar en `db/setup.js`.
- `orderRepository.createOrder`: guardar `auto_assign`.
- `orderCheckoutService.validateAndPrice`: devolver `autoAssign` solo para Aytencargo sin
  `driver_id` y con `payload.auto_assign === true`.
- `orderService.create`: si no hay repartidor específico y `autoAssign`, ofrecer al mejor
  disponible; si no hay, dejar pendiente y alertar al super admin.
- Nuevo `driverAutoAssignService`:
  - ofrecer una orden autoasignable a un repartidor con reserva atómica;
  - `offerPendingOrderToDriver` para el repartidor que habilita disponibilidad;
  - notificar por los canales existentes y hacer `broadcastDrivers`.
- `driverProfileService.setAvailability`: al pasar a disponible, intentar la autoasignación
  sin romper la respuesta si falla la notificación.
- Flujo de aceptación existente sin cambios: el repartidor acepta y se asigna `driver_id`.

## 4. Frontend

- Nuevo `CheckoutDraftContext`:
  - `businessId`, `addressId`, `channel`, `driverMode`, `driverId`, snapshot del repartidor;
  - persistencia en `sessionStorage`;
  - limpieza al vaciar carrito, crear pedido, cambiar de negocio o reset de sesión.
- Nueva `DeliveryStepPage` (`/carrito/entrega`):
  - guardia sin negocio/items → `/carrito`;
  - dirección activa como contexto;
  - modalidad si `direct_sales_enabled`;
  - lista de repartidores con opción de autoasignación;
  - si no hay repartidores, autoasignación preseleccionada;
  - continuar al checkout solo con una opción válida.
- `CheckoutPage`:
  - quitar selectores de modalidad y repartidor;
  - conservar ubicación y cupón;
  - mostrar modalidad/repartidor de solo lectura con enlace para cambiarlos;
  - si cambia la dirección y había repartidor específico, limpiar selección y avisar;
  - redirigir al paso de entrega si se entra directo sin selección.
- `CartPage`: navegar a `/carrito/entrega`.
- `App.jsx` y `ClientLayout.jsx`: ruta, header y meta.

## 5. Pruebas

- Nueva integración `driver-auto-assign.test.js`:
  - orden auto sin repartidores queda pendiente;
  - al activar un repartidor en zona recibe `requested_driver_id`;
  - al aceptar queda `driver_id`;
  - repartidor fuera de zona no recibe solicitud;
  - orden auto con repartidor ya disponible se ofrece al crear;
  - repartidor específico sigue funcionando.
- Lint backend/frontend y build frontend.

## 6. Criterios de aceptación

- [ ] Carrito lleva al paso de entrega.
- [ ] El paso permite modalidad, repartidor específico o autoasignación.
- [ ] Checkout solo permite editar ubicación y cupón.
- [ ] Cambiar dirección invalida repartidor específico y avisa.
- [ ] Autoasignación ofrece el pedido al activarse un repartidor compatible.
- [ ] Aceptar deja el pedido con repartidor asignado.
- [ ] Flujo específico y venta directa siguen funcionando.
- [ ] Lint, build y tests pasan.
