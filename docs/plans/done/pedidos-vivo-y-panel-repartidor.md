# Plan: pedidos en vivo, super admin y claridad del panel repartidor

> **Estado:** Implementado — commit `fc06aa2` (repo `ecomdelivery`).

## 1. Contexto

Se detectaron varios problemas de operación y claridad:

- Los pedidos nuevos no siempre aparecen sin refrescar la página. El bus SSE vive en
  memoria de cada worker del cluster (`CLUSTER_WORKERS=2` por defecto en producción),
  por lo que un evento publicado en un worker no llega a los clientes conectados a otro.
- Los pedidos nuevos no aparecen de inmediato en el panel de repartidores.
- El super admin necesita una vista de **órdenes activas** sin filtro de cercanía, con
  todos los datos de cliente y repartidor.
- `driverSummary.toSummary` calcula mal las distancias: `distance_to_store_km` usa
  repartidor→cliente y `distance_to_customer_km` usa cliente→cliente (siempre 0).
- Al aceptar un pedido, el repartidor se queda en la lista de disponibles.
- La orden activa del repartidor mezcla productos con demasiado texto y los botones
  "Ir a la tienda"/"Ir al domicilio" se ven pobres.
- Los pedidos cancelados del cliente aparecen junto a los activos.
- Login y registro no permiten mostrar la contraseña mientras se escribe.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Cancelados | Tabs dentro de Mis pedidos: `En curso` / `Finalizados` |
| D2 | Distancia | Mantener Haversine (línea recta); corregir solo el cálculo erróneo del repartidor |
| D3 | SSE multi-worker | Relé por IPC del cluster: worker → primary → demás workers |
| D4 | Super admin | Pestaña `Activas` por defecto, sin filtro de zona, con contactos completos |
| D5 | Ganancia al entregar | Modal con desglose envío + comisión |
| D6 | Mapa | Los botones abren Google Maps; no se cambia el proveedor de distancias |
| D7 | Seguridad | Emails de cliente/repartidor solo se exponen en el endpoint de super admin |

## 3. Cambios

### Backend

- **`src/services/eventsService.js`**: `publishLocal` + `publish` con relé IPC.
- **`src/boot/worker.js`**: el primary reenvía `sse_publish` a los demás workers; cada
  worker aplica `publishLocal` al recibirlo.
- **`src/services/driverSummary.js`**: corregir distancias comercio/cliente.
- **`src/repositories/orderRepository.js`**: emails, reputación/estado del repartidor,
  imagen del producto y filtro por múltiples estados.
- **`src/services/orderEvents.js`**: opciones explícitas para incluir contactos; emails
  ocultos por defecto.
- **`src/routes/super/orders.js`**: filtro `active=1`, serialización con contactos.
- **`src/services/driverService.js`**: órdenes activas con `earnings` y
  `earnings_breakdown`; mismas respuestas al aceptar/avanzar/entregar.
- **`src/services/driverBatchService.js`**: mantener consistencia del serializado.

### Frontend

- **`components/ui.jsx`**: `PasswordField` con toggle Eye/EyeOff.
- **`LoginPage.jsx`, `RegisterPage.jsx`**: usar `PasswordField`.
- **`MyOrdersPage.jsx`**: tabs En curso / Finalizados.
- **`CheckoutPage.jsx`**: invalidar pedidos del cliente y del repartidor al crear.
- **`driver/AvailablePage.jsx`**: navegar a la orden aceptada + refresco de respaldo.
- **`driver/ActivePage.jsx`**: nueva composición por cards y modal de ganancia.
- **`components/driver/DriverOrderCard.jsx`** (nuevo): Comercio, Domicilio, Productos,
  Subtotal en tienda, Total a cobrar y Ganancia.
- **`components/driver/DeliveryEarningsModal.jsx`** (nuevo): ganancia al entregar.
- **`super/OrdersPage.jsx`**: pestaña Activas por defecto.
- **`components/orders/SuperOrderCard.jsx`** (nuevo): datos completos de cliente,
  repartidor, comercio, domicilio, productos y totales.
- **`services/orderService.js`**: parámetro `active`.

### Documentación

- `docs/file-inventory.md`, `docs/rules/backend-rules.md`, `docs/rules/design-rules.md`,
  `README.md` y `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Un pedido nuevo aparece en Home, Mis pedidos y paneles de repartidor sin refrescar.
- [x] Con 2+ workers SSE, los eventos llegan a clientes conectados a cualquier worker.
- [x] Crear un pedido invalida las queries del cliente y del repartidor.
- [x] Las distancias del repartidor muestran comercio y cliente correctos.
- [x] Super admin abre en Activas, ve pedidos de cualquier zona y contactos completos.
- [x] Al aceptar, el repartidor llega a la orden aceptada resaltada.
- [x] La orden activa muestra cards claros de Comercio, Domicilio y Productos.
- [x] El total a cobrar se muestra grande y en negritas.
- [x] Al entregar se muestra la ganancia con desglose.
- [x] Mis pedidos separa activos de finalizados/cancelados.
- [x] Login y registro permiten mostrar/ocultar la contraseña.
- [x] `npm run lint` y `npm run build` pasan; tests de backend actualizados.

## 5. Notas

- No se requieren migraciones de base de datos.
- El polling de respaldo es solo para paneles operativos; el SSE sigue siendo la vía principal.
