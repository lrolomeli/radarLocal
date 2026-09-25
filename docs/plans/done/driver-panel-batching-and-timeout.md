# Panel del repartidor: multi-orden y timeout de pedidos estancados

> **Estado:** Implementado — commit `d51e06e`

## Contexto

Dos necesidades del panel del repartidor:

1. **Reputación por no completar la entrega.** El repartidor siempre debe completar la
   entrega; si el cliente no responde, el producto se lleva a las oficinas de Aytencargo.
   Se conserva el flujo actual de reporte de fraude con evidencia, y se agrega una
   penalización por pedidos aceptados que **nunca avanzan**.
2. **Múltiples órdenes al mismo tiempo.** Hoy `acceptOrder` bloquea de forma explícita si
   el repartidor tiene una orden activa (`driver_has_active_order`). Se quiere permitir
   agrupar varios pedidos **de la misma tienda** para repartirlos en una sola pasada, con
   un tope de entregas activas.

## Decisiones

| # | Decisión |
|---|---|
| D1 | Se mantiene el reporte de fraude con evidencia (descripción + capturas) y la sanción al cliente. |
| D2 | Se conserva la penalización por **Rechazar** tras aceptar (−1 punto, bloqueo en nivel 0). |
| D3 | Nuevo timeout: un pedido activo **sin cambio de estado** por más de `driver_stall_timeout_minutes` (default 30) se **libera a `pending`** y el repartidor pierde 1 punto (bloqueo si queda en nivel 0). Aplica a `accepted`, `at_store` y `on_the_way`. **Se excluye `arrived`** (ahí vive el flujo de fraude). |
| D4 | Solo se pueden agrupar pedidos del **mismo negocio**; aceptar otro negocio con lote activo → `driver_other_business`. |
| D5 | Tope de entregas activas configurable `driver_max_active_orders` (default 3). |
| D6 | La recolección es **en bloque**: un botón “llegué a la tienda” avanza a `at_store` todos los `accepted` del negocio. `on_the_way → arrived → delivered` se mantienen por pedido. |
| D7 | La oficina de Aytencargo es configurable por super admin (`office_address`, `office_latitude`, `office_longitude`) y se muestra con enlace a mapa en Devoluciones. |
| D8 | El agent que acepta pedidos adicionales desde **Disponibles**. |
| D9 | La expiración de estancados es **lazy** (se evalúa al leer `listActive`/`getProfile`/`listAvailable`), consistente con `expireStaleReturns`. |

## Implementación

### Backend
- `db/migrations/driver-batch-orders.sql` + registro en `db/setup.js`.
- `settingsRepository`: defaults y `getDriverConfig().maxActiveOrders`, `getStallTimeoutMinutes`, `getOfficeConfig`.
- `driverService`:
  - `expireStalledOrders(db)`: libera pedidos estancados (UPDATE atómico que excluye `arrived`), penaliza, emite SSE, renotifica zona y avisa por correo.
  - `acceptOrder`: lock transaccional del repartidor, tope de activos, mismo negocio.
  - `atStoreBatch`: avanza en bloque los `accepted` de un negocio.
  - `getProfile`: `max_active_orders` + `active_orders_count`.
  - `listAvailable`: `from_current_business` por resumen.
- `routes/driver.js`: `POST /driver/orders/at-store-batch`.
- `fraudReportService.listDriverReturns`: incluye datos de oficina.
- `suspensionNotifications`: correo de pedido estancado.
- `routes/super/settings.js`: GET/PUT de `driver_max_active_orders`, `driver_stall_timeout_minutes` y `office_*`.

### Frontend
- `driverService`: `atStoreBatch`.
- `AvailablePage`: agrupa/resalta pedidos del negocio activo, muestra cupo, deshabilita otros negocios.
- `ActivePage`: agrupa por negocio y usa el botón de recolección en bloque.
- `DriverLayout`: badge de conteo en “Mi entrega”.
- `ReturnsPage` y `FraudReportModal`: muestran la oficina con enlace a mapa.
- `SettingsPage` + `superSettingsService`: campos de tope, timeout y oficina (pin con `MapSection`).

### Pruebas
- `driver-accept.test.js`: el caso “impide tomar una segunda orden” se reemplaza por: permite misma tienda hasta el tope, rechaza otro negocio y rechaza al exceder el tope.
- Nuevas: `at-store-batch`, expiración de estancados y oficina en settings.

### Documentación
- `docs/specs/reputation.md`, `docs/rules/backend-rules.md`, `docs/rules/design-rules.md`,
  `docs/file-inventory.md` y `docs/plans/README.md`.

## Criterios de aceptación
- Un repartidor puede tener hasta `driver_max_active_orders` entregas activas, todas del mismo negocio.
- No puede aceptar pedidos de otro negocio mientras tenga lote activo, ni exceder el tope.
- “Llegué a la tienda” mueve a `at_store` todos los `accepted` del negocio; cada pedido conserva sus pasos posteriores.
- Un pedido `accepted`/`at_store`/`on_the_way` sin cambios por el timeout se libera a `pending` y penaliza al repartidor; `arrived` no se penaliza.
- La oficina configurada se muestra en Devoluciones con enlace al mapa.
