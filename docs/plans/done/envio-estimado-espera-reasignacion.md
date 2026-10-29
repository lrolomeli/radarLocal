# Plan: envío estimado, puntos por espera y reasignación

> **Estado:** Implementado — commit `13b43eb`.

## Contexto

Cuando el cliente elige autoasignación y no hay repartidores, el pedido se crea con envío `$0`.
Además, al declinar una solicitud el pedido queda sin reoferta y no hay incentivo por el tiempo de
espera.

## Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Envío estimado | Solo en autoasignación sin repartidor: `ceil(distancia_m / 250) × 5` + `ceil(subtotal × 10 / 100)` en `driver_risk`. |
| D2 | Snapshot | `orders.delivery_fee_estimated`; al aceptar se reemplaza por el envío real. |
| D3 | Bono por espera | `+1 punto por cada 5 minutos`, sin tope; se congela al aceptar y se paga al entregar. |
| D4 | Declinar | Siempre `−20` puntos, también en autoasignación. |
| D5 | Reoferta | Tras declinar/liberar/expirar se reofrece al siguiente disponible, excluyendo al que declinó. |
| D6 | Cancelación | Sin penalización mientras no haya repartidor; bloqueada después de asignado. |

## Backend

- Migración: `orders.delivery_fee_estimated`, `orders.driver_wait_bonus_points`.
- `driverPricing.js`: envío estimado con defaults.
- `driverReputation.js`: bono por espera.
- `orderCheckoutService`: estimación en autoasignación; total y snapshots.
- `orderPricingService`: recalcular real al aceptar y estimado al liberar/rechazar/expirar.
- `driverDeliveryService`: penalización al declinar, bono y reoferta.
- `driverAutoAssignService`: reoferta excluyendo al repartidor que declinó.
- `driverLevelService` y `driverRatingService`: sumar bono.
- `driverRequestService`: exponer bono estimado en solicitudes.
- Eventos y repositorio: serializar/persistir campos nuevos.

## Frontend

- Checkout: «Envío estimado» y nota de ajuste.
- Confirmación: mensaje de pedido registrado buscando repartidor.
- Pedidos y tarjetas: etiqueta de envío estimado.
- Solicitudes del repartidor: mostrar puntos extra por espera.
- El botón de cancelar sigue apareciendo solo en `pending`.

## Pruebas

- Unitarias de estimación y bono.
- Integración: estimación, aceptación con ajuste, bono, declinar con −20 y reoferta, cancelación.

## Criterios de aceptación

- [ ] Autoasignación sin repartidor muestra envío estimado, no `$0`.
- [ ] Al aceptar se reemplaza por el envío real.
- [ ] El bono por espera se muestra y se paga al entregar.
- [ ] Declinar siempre resta 20 puntos y reofrece.
- [ ] Cancelar sin repartidor funciona; con repartidor se bloquea.
- [ ] Lint, build y tests pasan.
