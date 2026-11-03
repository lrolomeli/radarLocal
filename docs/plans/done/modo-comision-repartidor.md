# Plan: modo de comisión configurable y tarifa por bloques del repartidor

> **Estado:** Implementado — commit `27d6e73`. Sustituido por la comisión unificada al cumplidor
> (`comision-unificada-cumplidor.md`): se retiró el modo `platform` y la comisión de repartidor
> quedó en 5%.

## 1. Contexto

Hoy el cliente paga `subtotal + comisión de plataforma + envío por distancia`. La comisión se
calcula con `ceil(subtotal × commission_rate / 100)` y el repartidor recibe el envío más el 50%
de esa comisión. La distancia del repartidor usa una fórmula continua
(`base + $/km × km^factor`, con mínimos y máximos).

Se requiere que el super admin pueda elegir entre dos modos:

- **`platform`:** se conserva la comisión de plataforma y el repartidor cobra solo distancia.
- **`driver_risk`:** la plataforma no cobra comisión; el repartidor cobra distancia más un
  porcentaje de riesgo sobre el subtotal.

Además, la tarifa de distancia cambia para todos los repartidores a un esquema por bloques:
**$5 cada 250 metros**, redondeando hacia arriba. El riesgo inicia en **10%**, también
redondeado hacia arriba. El repartidor puede editar bloque, precio y porcentaje.

## 2. Fórmulas

```text
Distancia (ambos modos):
  bloques      = max(1, ceil(distancia_total_m / delivery_block_meters))
  envío_base   = bloques × delivery_block_price

Modo platform:
  servicio     = ceil(subtotal × commission_rate / 100)
  envío        = envío_base
  total        = subtotal + servicio + envío − descuento
  repartidor   = envío + 50% × servicio

Modo driver_risk:
  servicio     = 0
  riesgo       = ceil(subtotal × risk_fee_pct / 100)
  envío        = envío_base + riesgo
  total        = subtotal + envío − descuento
  repartidor   = envío completo
```

## 3. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Setting global | `commission_mode` = `driver_risk` (default) \| `platform`. |
| D2 | Alcance | Aplica a pedidos Aytencargo. La venta directa/pickup no cobra comisión al cliente; su 5% al negocio se documenta en `tienda-independiente-pickup.md`. |
| D3 | Defaults del repartidor | `risk_fee_pct = 10`, `delivery_block_meters = 250`, `delivery_block_price = 5`. |
| D4 | Repartidores existentes | Backfill a los nuevos defaults. |
| D5 | Redondeo | Bloques y riesgo con `ceil`; el riesgo se redondea al siguiente peso. |
| D6 | Edición | El repartidor puede editar bloque, precio por bloque y porcentaje de riesgo. |
| D7 | Fórmula anterior | Se retira de UI/cálculo. Las columnas viejas quedan obsoletas. |
| D8 | Snapshots | `orders.commission_mode`, `orders.risk_fee_rate`, `orders.risk_fee_amount`. |
| D9 | Cambio de modo | Solo afecta pedidos nuevos; los pendientes conservan su snapshot. |
| D10 | Ganancias | En `driver_risk` el repartidor recibe el envío completo; comisión de plataforma 0. |
| D11 | Descuentos | Cupones `covers_service` cubren comisión (si existe) + envío. |

## 4. Backend

- Migración `db/migrations/commission-mode.sql`:
  - `drivers.risk_fee_pct NUMERIC(5,2) NOT NULL DEFAULT 10`
  - `drivers.delivery_block_meters INTEGER NOT NULL DEFAULT 250`
  - `drivers.delivery_block_price NUMERIC(10,2) NOT NULL DEFAULT 5`
  - `orders.commission_mode TEXT NOT NULL DEFAULT 'platform'`
  - `orders.risk_fee_rate NUMERIC(5,2)`
  - `orders.risk_fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0`
  - registrar en `db/setup.js` y reflejar en `db/init.sql`.
- Settings: default `commission_mode`, `getCommissionMode`, `GET/PUT /_super/settings`, `GET /api/config`.
- `helpers/driverPricing.js`: normalizar/validar los nuevos campos y calcular
  `distance_fee + risk_fee`.
- Perfil y repositorio del repartidor: exponer/guardar los nuevos campos y dejar de usar los viejos.
- Disponibilidad y resolución de repartidor: recibir `subtotal` y modo, devolver desglose.
- Checkout: calcular comisión 0 y riesgo en `driver_risk`; la venta directa/pickup sigue el plan de tienda independiente.
- Persistencia: snapshots en `orderRepository` y `orderPricingService.recalculateOrderTotals`.
- Ofertas/aceptación: recalcular con el modo del pedido y el porcentaje vigente del repartidor.
- Ganancias: desglose `distance_fee`, `risk_fee`, `commission`, sin duplicar el riesgo.
- Eventos: serializar los nuevos campos.

## 5. Frontend

- `/super/ajustes`: selector de modo; comisión de plataforma deshabilitada en `driver_risk`.
- `/repartidor/precio-envio`: campos de bloque (metros), precio por bloque y riesgo (%),
  con vista previa por distancia y ejemplo de subtotal.
- Paso de entrega: enviar `subtotal` a `availableDrivers` y mostrar el fee con riesgo.
- Checkout: ocultar «Servicio» en `driver_risk`; mostrar el desglose del envío.
- Tarjetas/modales: ocultar Servicio en modo nuevo y desglosar Envío base + Riesgo.

## 6. Pruebas

- Unitarias de bloques, riesgo y redondeo hacia arriba.
- Integración `commission-mode.test.js`: toggle, validaciones, cotización en ambos modos,
  repartidor elegido, autoasignación, recálculo al aceptar, venta directa sin comisión al cliente y snapshots.
- Actualizar `tests/helpers/api.js`, `driver-selection.test.js`, `settings.test.js` y
  `tests/helpers/db.js`.
- Lint backend/frontend, Jest y build frontend.

## 7. Criterios de aceptación

- [ ] El super admin alterna entre `platform` y `driver_risk`.
- [ ] En `driver_risk` el checkout suma solo subtotal + envío del repartidor.
- [ ] El envío usa `ceil(distancia / bloque) × precio` con default 250 m / $5.
- [ ] El riesgo inicia en 10% y se redondea hacia arriba.
- [ ] El repartidor edita bloque, precio y riesgo.
- [ ] La venta directa y pickup no cobran comisión al cliente.
- [ ] El historial conserva su modo y montos.
- [ ] Lint, build y tests pasan.
