# Plan: app centrada en repartidores — zona, precio y selección de repartidor

> **Estado:** Implementado — zona, radio, precio y selección de repartidor (commit `12ce780`).

## Contexto

> Nota: el tab **Disponibles** descrito en este plan fue reemplazado por **Solicitudes** en el commit `12ce780`. El flujo de zona, precio y selección de repartidor quedó implementado.

El proyecto se reorienta a los repartidores. El negocio ya no define el rango de entrega de
Aytencargo: el repartidor configura su zona, su radio y su precio, y el cliente elige entre
los repartidores disponibles.

### Lo que ya existe

- `drivers` tiene `base_latitude`/`base_longitude`, `is_available`, `active`,
  reputación y bloqueo.
- Existe un radio global `settings.driver_notify_radius_km` (0.5 km) usado para:
  - Notificar pedidos (`driverService.notifyDriversInZone`).
  - Listar pedidos disponibles (`driverService.listAvailable`).
  - Validar aceptación (`driverService.acceptOrder`).
- Los pedidos Aytencargo se crean `pending` sin `driver_id`; cualquier repartidor elegible
  puede aceptarlos.
- `orders.driver_id` se asigna al aceptar.
- El envío Aytencargo usa tarifas globales por bloques.
- El checkout no permite elegir repartidor.
- La tab **Disponibles** del repartidor muestra pedidos pendientes dentro del radio global.

### Fase 1 implementada

- Eliminado `businesses.delivery_max_distance_km` de UI, backend, DB y tests.
- Eliminado `in_range` / “fuera de rango” del storefront.
- Venta directa conserva `direct_delivery_max_distance_km`; vacío = sin límite.
- Pedidos Aytencargo ya no se bloquean por distancia de negocio.
- Distancia sigue mostrándose como referencia.

## Decisiones de producto

- El repartidor define:
  - Su zona base usando su ubicación actual.
  - El radio de cobertura desde esa zona.
  - Su fórmula de precio de envío.
- Un pedido solo se ofrece a un repartidor si **el negocio y el domicilio del cliente**
  están dentro de su radio.
- El cliente elige repartidor entre los disponibles y ve el precio estimado de cada uno.
- El repartidor elegido **debe aceptar** el pedido.
- Si no hay repartidores, el pedido se crea sin asignar con envío **$0**.
- Al aceptar un repartidor se recalcula el envío y el total; el cliente recibe el aviso.
- El envío queda fijo desde que el repartidor acepta.
- Si el repartidor rechaza, no acepta a tiempo o libera el pedido, este vuelve al pool y el
  envío se recalcula con el siguiente repartidor.
- Un rechazo de solicitud directa no penaliza reputación. Liberar una entrega aceptada
  mantiene la penalización actual.
- El cliente puede cancelar mientras el pedido siga `pending`.
- La venta directa de la tienda no usa repartidor ni esta selección.

## Fórmula de precio del repartidor

Fórmula configurable:

```text
fee = max(min_fee, min(max_fee, base_fee + price_per_km × distancia^factor))
```

- Distancia: **zona del repartidor → negocio + negocio → cliente**.
- Factor seleccionable en UI: `1` (lineal), `1.5` (progresiva), `2` (cuadrática).
- Defaults propuestos:
  - `base_fee = 5`
  - `price_per_km = 20`
  - `factor = 2`
  - `min_fee = 10`
  - `max_fee = null`
- Con esos defaults: 0.5 km → $10; 1 km → $25.
- Redondear a 2 decimales.
- El repartidor ve una vista previa para 1, 3 y 5 km.

## Modelo de datos

### `drivers`

Agregar:

```sql
service_radius_km NUMERIC(5,2) NOT NULL DEFAULT 0.5
delivery_base_fee NUMERIC(10,2) NOT NULL DEFAULT 5
delivery_price_per_km NUMERIC(10,2) NOT NULL DEFAULT 20
delivery_distance_factor NUMERIC(4,2) NOT NULL DEFAULT 2
delivery_min_fee NUMERIC(10,2) NOT NULL DEFAULT 10
delivery_max_fee NUMERIC(10,2)
```

- Migración nueva.
- Backfill implícito con defaults; el repartidor puede editar.
- Dejar de usar `settings.driver_notify_radius_km`.
- El repartidor solo es elegible si tiene base, radio > 0, precios válidos, está activo,
  disponible, no bloqueado y con capacidad.

### `orders`

Agregar:

```sql
requested_driver_id VARCHAR REFERENCES users(uid)
driver_offer_expires_at TIMESTAMP
```

- `driver_id` sigue nulo hasta que el repartidor acepta.
- Índice por `requested_driver_id`.
- `delivery_fee` y `total` se actualizan al aceptar/rechazar/liberar.
- No se agrega snapshot de fórmula: el total final queda en `delivery_fee`/`total`.

### Settings

- Nuevo `driver_offer_timeout_minutes` default `10`.
- Exponerlo en `/super/ajustes` (sección Repartidores).
- `delivery_block_meters` / `delivery_block_price` dejan de usarse para Aytencargo.
  Pueden eliminarse de la UI de ajustes y del código en esta fase; la venta directa usa
  sus propios campos.

## Backend

### Helpers/servicios nuevos

- `helpers/driverPricing.js`:
  - `validateDriverPricing(payload)`
  - `computeDriverFee(driver, distanceKm)`
- Helper de rutas:
  - `driverRouteDistances(driver, order)` → distancia a negocio, a cliente y total.
  - `driverCoversOrder(driver, order)` → ambas distancias ≤ `service_radius_km`.

### Repartidor

- `driverRepository`:
  - Leer/escribir radio y campos de precio.
  - `listNotifiable` debe incluir radio/precio.
- `driverService.getProfile`:
  - Devolver `service_radius_km` y campos de pricing.
  - Dejar de devolver el radio global.
- Nuevo `PUT /api/driver/zone`:
  - Guarda ubicación, radio y fórmula.
  - Valida radio 0.1–999 km.
  - Valida base/precio/min/max ≥ 0 y factor en [1, 1.5, 2].
  - `min_fee <= max_fee` si hay máximo.
- `setAvailability` sigue solo para el toggle de disponibilidad.
- `notifyDriversInZone`:
  - Usar el radio de cada repartidor.
  - Exigir negocio y cliente dentro de su radio.
- `listAvailable`:
  - Incluir pedidos solicitados a este repartidor (`requested_driver_id = uid`).
  - Incluir pedidos sin asignar (`requested_driver_id IS NULL`) que cubra.
  - Devolver `requested_to_me`, distancia a negocio/cliente, envío estimado y ganancia
    estimada para ese repartidor.
  - Excluir repartidores con pedidos activos de otro negocio o al tope de capacidad.
- `acceptOrder`:
  - Validar que el pedido esté `pending`, sin `driver_id`.
  - Si tiene `requested_driver_id`, solo ese repartidor puede aceptarlo.
  - Validar cobertura negocio+cliente con su radio.
  - Validar disponibilidad, bloqueo y capacidad.
  - Calcular envío con su fórmula vigente.
  - Recalcular total y descuento si aplica.
  - Guardar `driver_id`, estado `accepted`, `accepted_at`.
  - Limpiar `requested_driver_id` y `driver_offer_expires_at`.
  - Notificar al cliente y al negocio.
- Nuevo `POST /api/driver/orders/:id/reject`:
  - Solo para pedidos con `requested_driver_id = uid`.
  - Sin penalización de reputación.
  - Limpiar solicitud, envío $0 y total sin envío.
  - Volver al pool y notificar a repartidores elegibles.
- `releaseOrder`:
  - Mantener penalización actual.
  - Limpiar `driver_id`, estado `pending`, envío $0, total sin envío.
  - Volver al pool y notificar a repartidores elegibles.
- `expireDriverOffers`:
  - Pedidos `pending` con `requested_driver_id` y `driver_offer_expires_at < now()`.
  - Limpiar solicitud y envío, volver al pool.
  - Notificar al cliente.
  - Ejecutar desde `expireStalledOrders` o desde el scheduler existente.

### Cliente / pedidos

- `orderService.validateAndPrice`:
  - Aceptar `driver_id` opcional en el payload.
  - Si canal `store`: ignorar `driver_id`, conservar lógica actual.
  - Si canal `aytencargo` y hay `driver_id`:
    - Validar repartidor y cobertura negocio+cliente.
    - Calcular envío con `computeDriverFee`.
  - Si canal `aytencargo` y no hay `driver_id`:
    - Envío $0.
- `orderService.create`:
  - Con repartidor: guardar `requested_driver_id`, expiración y total con envío.
  - Sin repartidor: `requested_driver_id = null`, envío $0.
  - No llamar a `notifyDriversInZone` cuando hay repartidor solicitado; notificar solo a
    ese repartidor.
- Nuevo `GET /api/orders/available-drivers?business_id=&address_id=`:
  - Autenticado.
  - Valida negocio activo y dirección del usuario.
  - Devuelve repartidores elegibles con:
    - `id`, nombre, nivel de reputación.
    - `distance_to_store_km`, `distance_to_customer_km`, `total_distance_km`.
    - `service_radius_km`.
    - `delivery_fee`.
  - Sin teléfono/email hasta que acepte.
- Cálculo de total:
  - `subtotal` y `commission_amount` no cambian.
  - `delivery_fee` puede cambiar al aceptar.
  - Recalcular `discount_amount` si hay cupón que cubre envío/servicio.
  - `total = subtotal + commission_amount + delivery_fee - discount_amount`.

## Frontend

### Repartidor — Mi zona

- Paso 1: ubicación actual (GPS; se conserva).
- Paso 2: radio de cobertura.
- Paso 3: fórmula de precio:
  - Tarifa base.
  - Precio por km.
  - Factor con presets Lineal / Progresiva / Cuadrática.
  - Mínimo y máximo opcionales.
  - Vista previa para 1, 3 y 5 km.
- Usar `ApplyChangesBar` para guardar radio/precio.
- Si falta ubicación o radio, mostrar aviso de que no aparecerá como disponible.

### Repartidor — Disponibles

- Pedidos solicitados a él:
  - Badge “El cliente te eligió”.
  - Botones Aceptar / Rechazar.
- Pedidos del pool:
  - Solo si negocio y cliente están dentro de su radio.
  - Botón Aceptar.
- Mostrar:
  - Distancia a negocio.
  - Distancia a cliente.
  - Envío estimado.
  - Ganancia estimada.
- Ajustar perfil/header para mostrar su radio propio.

### Cliente — Checkout

- Nueva sección **Elige tu repartidor** para Aytencargo.
- Query de repartidores disponibles al tener negocio + dirección.
- Cada tarjeta:
  - Nombre y reputación.
  - Distancia al negocio y al cliente.
  - Precio de envío estimado.
  - Cobertura.
- Ordenar por precio ascendente y luego reputación.
- Si hay repartidores: selección obligatoria.
- Si no hay:
  - Aviso “No hay repartidores disponibles”.
  - Se permite crear el pedido sin asignar con envío $0.
- El resumen usa el envío del repartidor elegido; sin repartidor muestra “Por asignar”.
- `quote` y `create` incluyen `driver_id` solo si hay selección.
- La confirmación indica que el repartidor debe aceptar y que el total puede cambiar al
  aceptar.

### Cliente — Pedidos

- Mientras `pending`:
  - Con repartidor solicitado: “Esperando que [repartidor] acepte”.
  - Sin repartidor: “Buscando repartidor”.
- Al aceptar: mostrar repartidor asignado y total recalculado.
- Refresco por SSE y polling existentes.

### Notificaciones

- Pedido con repartidor elegido: notificar solo a ese repartidor (SSE/email/WhatsApp).
- Pedido sin asignar: notificar a repartidores elegibles según radio/cobertura.
- Aceptación: avisar al cliente con el total final.
- Rechazo/timeout: avisar al cliente y volver a notificar al pool.
- Liberación: avisar al cliente y volver a notificar al pool.

## Archivos previstos

### Backend

- `backend/db/migrations/driver-zone-pricing.sql`
- `backend/db/migrations/order-driver-offer.sql`
- `backend/db/init.sql`
- `backend/src/repositories/driverRepository.js`
- `backend/src/repositories/orderRepository.js`
- `backend/src/services/driverService.js`
- `backend/src/services/driverSummary.js`
- `backend/src/services/driverReputationService.js`
- `backend/src/services/orderService.js`
- `backend/src/services/notificationService.js`
- `backend/src/services/settingsService` / `settingsRepository.js`
- `backend/helpers/driverPricing.js` (nuevo)
- `backend/routes/driver.js`
- `backend/routes/orders.js`
- `backend/routes/super/settings.js` si se expone el timeout
- Tests de integración y helpers.

### Frontend

- `frontend/src/pages/driver/ZonePage.jsx`
- `frontend/src/pages/driver/AvailablePage.jsx`
- `frontend/src/pages/driver/DriverHeader.jsx`
- `frontend/src/pages/CheckoutPage.jsx`
- `frontend/src/components/orders/OrderConfirmationModal.jsx`
- `frontend/src/pages/MyOrdersPage.jsx` / `OrderDetailPage.jsx` si aplica
- `frontend/src/services/driverService.js`
- `frontend/src/services/orderService.js`
- `frontend/src/components/...` para tarjetas de repartidor en checkout.

## Pruebas

- Migraciones y helpers de test.
- Repartidor:
  - Guarda ubicación, radio y fórmula.
  - Validaciones de radio/precio.
  - `computeDriverFee` con presets.
- Disponibilidad:
  - Negocio y cliente dentro/fuera del radio.
  - Exclusión por bloqueo, capacidad u otro negocio activo.
  - Precio estimado por repartidor.
- Checkout:
  - Selección de repartidor y precio.
  - Sin repartidores → pedido sin asignar y envío $0.
  - Cotización con y sin `driver_id`.
- Pedido:
  - Repartidor solicitado debe aceptar.
  - Otro repartidor no puede aceptar una solicitud dirigida.
  - Aceptación recalcula envío/total y descuento.
  - Rechazo → pool, envío $0.
  - Timeout de 10 min → pool.
  - Liberación → pool.
  - Cupones que cubren envío/servicio al recalcular.
- Frontend lint/build.

## Fases de implementación

1. **Modelo y configuración del repartidor:** migraciones, campos, endpoint `/driver/zone`,
   UI de zona/radio/fórmula y tests.
2. **Precio y disponibilidad:** helper de precio, cobertura negocio+cliente, endpoint de
   repartidores disponibles para checkout.
3. **Checkout y creación:** selección de repartidor, quote/create con `driver_id`,
   pedido sin asignar envío $0.
4. **Oferta y aceptación:** `requested_driver_id`, aceptar/rechazar, timeout, recálculo de
   total, notificaciones y tab Disponibles.
5. **Liberación y pulido:** release al pool, cupones, SSE, textos, documentación y pruebas.

## Fuera de alcance

- Cambiar el modo de precio público del negocio.
- Reparto de utilidades distinto al actual (envío + comisión para el repartidor).
- Edición manual del envío después de aceptado.
- Rediseño completo del panel del repartidor.

## Criterios de aceptación

- Cada repartidor configura ubicación, radio y fórmula desde su panel.
- Solo aparecen repartidores que cubren negocio y cliente.
- El cliente ve precio estimado por repartidor y elige uno; si no hay, crea pedido sin
  asignar con envío $0.
- El repartidor elegido debe aceptar.
- Al aceptar se recalcula envío y total; el cliente recibe aviso.
- Rechazo/timeout/liberación devuelven el pedido al pool con envío $0.
- El envío queda fijo después de la aceptación.
- Lint, build y suite backend pasan.
