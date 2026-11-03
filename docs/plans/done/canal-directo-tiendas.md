# Plan: canal de venta directa por tienda

> **Estado:** Implementado — commit `17ab1f8` (repo `ecomdelivery`). La comisión del 5% al
> cliente fue sustituida por la comisión unificada al cumplidor
> (`comision-unificada-cumplidor.md`).

## 1. Contexto

Hoy todo pedido pasa por el esquema de Aytencargo: el cliente paga una línea de
**servicio** global (15% por defecto), un **envío** calculado por bloques de distancia
globales y la entrega la realiza un repartidor de Aytencargo que toma el pedido desde
`/repartidor/disponibles`.

Se quiere que un negocio pueda habilitar un **segundo canal de venta**: el cliente, en el
checkout, elige entre:

1. **Entrega Aytencargo** — esquema actual (comisión global, envío global, repartidor).
2. **Entrega directa de la tienda** — la tienda define su envío, la comisión de plataforma
   baja a **5%** y la logística la gestiona la tienda fuera de Aytencargo.

El carrito no cambia. El negocio habilita el canal desde su panel; no requiere aprobación
del super admin.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Canales | `aytencargo` y `store`, simultáneos si el negocio los habilita |
| D2 | Comisión Aytencargo | Global `commission_rate` (default 15), editable por super admin |
| D3 | Comisión tienda | Global `store_commission_rate` (default 5), editable por super admin |
| D4 | Quién paga la comisión | El cliente, como línea «Servicio» |
| D5 | Envío tienda | La tienda elige monto fijo o bloques de distancia |
| D6 | Distancia tienda | `direct_delivery_max_distance_km` con fallback a `delivery_max_distance_km` |
| D7 | Logística tienda | Fuera de Aytencargo; sin `driver_id` ni repartidores |
| D8 | Quién habilita | El admin del negocio desde `/admin/:id/envios` |
| D9 | Snapshot | `orders.fulfillment_channel` y `orders.commission_rate` |
| D10 | Histórico | Los pedidos existentes quedan como `aytencargo`; no se reescriben |

### Fórmulas

**Aytencargo** (sin cambios):

```text
servicio = ceil(subtotal × commission_rate / 100)
envío    = ceil(distancia_m / delivery_block_meters) × delivery_block_price
```

**Tienda**:

```text
servicio = ceil(subtotal × store_commission_rate / 100)
envío    = modo fixed  -> direct_delivery_fixed_fee
           modo blocks -> ceil(distancia_m / direct_delivery_block_meters)
                          × direct_delivery_block_price
```

En ambos: `total = subtotal + servicio + envío − descuento`.

## 3. Cambios

### 3.1 Base de datos

- `db/migrations/business-direct-sales.sql`:
  - `direct_sales_enabled` BOOLEAN DEFAULT false
  - `direct_delivery_mode` VARCHAR(20) DEFAULT 'fixed'
  - `direct_delivery_fixed_fee` NUMERIC(10,2) DEFAULT 0
  - `direct_delivery_block_meters` INTEGER DEFAULT 100
  - `direct_delivery_block_price` NUMERIC(10,2) DEFAULT 4
  - `direct_delivery_max_distance_km` NUMERIC(5,2) NULL
  - `direct_delivery_time_estimate` VARCHAR(120) NULL
- `db/migrations/order-fulfillment-channel.sql`:
  - `fulfillment_channel` VARCHAR(20) NOT NULL DEFAULT 'aytencargo'
  - `commission_rate` NUMERIC(5,2) NULL
- Registrar ambas en `db/setup.js`.
- Agregar los campos a `BUSINESS_FIELDS` (`businessRepository`) y a
  `serializeOrder` (`orderEvents`).

### 3.2 Settings globales

- `settingsRepository`: `store_commission_rate` default 5 y `getStoreCommissionRate`.
- `routes/super/settings.js`: GET incluye `store_commission_rate`; PUT valida 0–100.
- `pages/super/SettingsPage.jsx`: dos tasas (Aytencargo y tienda).

### 3.3 Configuración del negocio

- `routes/admin/business.js` y `routes/super/businesses.js`: aceptan y validan los campos
  `direct_*`.
- `helpers/business.js`: validación de modo, montos, bloques, distancia y tiempo.
- `routes/admin/businesses.js` y `storefrontService`: exponen la configuración.
- `pages/admin/ShippingPage.jsx`: sección «Venta directa / entrega propia» con toggle,
  modo, montos, distancia y tiempo.

### 3.4 Cotización y pedidos

- `orderService.validateAndPrice`: lee `fulfillment_channel`, valida que el negocio tenga
  venta directa y usa la tasa/envío/distancia que correspondan.
- `orderService.create`: persiste `fulfillment_channel` y `commission_rate`; solo notifica
  a drivers si el canal es `aytencargo`.
- `orderService` en modificación: conserva el canal original.
- `orderRepository.createOrder`: columnas nuevas.
- `quote`: devuelve `fulfillment_channel` y `commission_rate`.

### 3.5 Exclusión de drivers

- `orderRepo.findAll`: filtro por canal.
- `driverService.listAvailable`: solo `aytencargo`.
- `driverService.acceptOrder` y `orderService.accept`: rechazan pedidos `store`.
- `notifyDriversInZone` y alerta de «sin repartidor» solo para `aytencargo`.

### 3.6 Gestión del pedido por la tienda

- `POST /api/admin/businesses/:id/orders/:orderId/status`.
- Solo pedidos `store`; transiciones `pending → accepted → on_the_way → delivered`
  (y `pending → delivered`).
- `delivered` sin código de entrega ni `driver_id`.
- `pages/admin/OrdersPage.jsx`: botones para pedidos de tienda; Aytencargo sigue solo
  lectura.

### 3.7 Checkout y visualización

- `CheckoutPage`: selector de canal cuando `business.direct_sales_enabled`; re-cotiza al
  cambiar; etiquetas «Envío (Aytencargo)» / «Envío (tienda)».
- `CartContext`: snapshot del negocio incluye `direct_*`.
- `OrderCard`: muestra el canal y oculta repartidor en pedidos de tienda.
- `orderService` (frontend): método para avanzar el estado del pedido de tienda.
- `BusinessesPage` (super): badge «Venta directa».

### 3.8 Notificaciones

- Incluir el canal en el correo de pedido nuevo.
- Para `store`, el negocio recibe el aviso de venta directa y no se notifica a drivers.

## 4. Pruebas

- `tests/integration/store-direct-sales.test.js`:
  - habilitar/configurar venta directa.
  - cotización fija y por bloques con 5%.
  - cotización Aytencargo con 15%.
  - rechazo si el canal no está habilitado.
  - rango propio de la tienda.
  - snapshot de canal/tasa.
  - pedido `store` invisible para drivers y rechazado en accept.
  - admin de tienda avanza/entrega; no puede tocar Aytencargo.
  - cupones en ambos canales.
  - cambios de tasa no reescriben pedidos históricos.
- `tests/integration/settings.test.js`: `store_commission_rate`.

## 5. Criterios de aceptación

- [x] Un negocio habilita venta directa y configura envío fijo o por bloques.
- [x] El checkout muestra dos opciones solo si el canal está habilitado.
- [x] Aytencargo conserva comisión/envío/distancia y flujo de repartidores.
- [x] Tienda usa 5%, envío propio y no genera pedidos disponibles para drivers.
- [x] El admin de tienda puede cerrar el pedido como entregado.
- [x] El super admin edita ambas tasas.
- [x] Los pedidos históricos conservan sus montos.
- [x] Tests y lint pasan (backend 254 tests, frontend lint + build).

## 6. Fuera de alcance (fase 1)

- Liquidación/settlement del 5% y del efectivo cobrado por la tienda.
- Cuentas de repartidores propios de la tienda.
- Definir si los cupones financiados por Aytencargo aplican al envío de la tienda.
- Cancelación de pedidos de tienda por el negocio más allá de «No surtido».

## 7. Commits

- `17ab1f8` — `feat(tienda): agrega canal de venta directa con envío propio`.
