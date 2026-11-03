# Plan: tienda independiente, pickup y comisión del 5%

> **Estado:** Implementado — commit `27d6e73`. El cargo del 5% al negocio fue sustituido por la
> comisión unificada al cumplidor (`comision-unificada-cumplidor.md`).

## 1. Contexto

Hoy la venta directa cobra 5% al cliente como línea «Servicio» (`store_commission_rate`) y no
existe pickup. Se requiere separar dos figuras:

- **Negocio administrado por Aytencargo:** la plataforma gestiona catálogo y cobra comisión al
  cliente en pedidos Aytencargo.
- **Negocio independiente:** solicita permiso, es aprobado por el super admin y puede habilitar
  entrega propia y pickup. Al cliente no se le cobra comisión en esas ventas; el negocio acumula
  un cargo del 5% del subtotal.

El 5% solo aplica a pedidos de **entrega propia y pickup**, se genera al crear el pedido y se
revierte si se cancela o queda no surtido. Los pedidos con repartidor de Aytencargo siguen usando
el modo global de comisión.

## 2. Fórmulas

```text
Aytencargo:
  platform     -> subtotal + comisión cliente + envío repartidor
  driver_risk  -> subtotal + envío repartidor con riesgo

Entrega propia / pickup:
  comisión cliente = 0
  cargo negocio    = ceil(subtotal × business_commission_rate / 100)
  pickup           = sin envío ni repartidor
```

## 3. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Permiso | `businesses.self_fulfillment_status` (`disabled/requested/approved/suspended`). |
| D2 | Solicitud | El admin del negocio solicita; el super admin aprueba/rechaza. |
| D3 | Pickup | `businesses.pickup_enabled`; requiere permiso aprobado. |
| D4 | Cargo | Configurable (default 0%) sobre el subtotal, techo a entero, al crear el pedido. |
| D5 | Reversión | Cancelado o no surtido cancela el cargo; si ya estaba pagado genera crédito. |
| D6 | Pago | El super admin registra pagos; se aplican FIFO a cargos pendientes. |
| D7 | Mora | `business_commission_grace_days` (default 7) y suspensión automática configurable. |
| D8 | Suspensión | Bloquea entrega propia y pickup; Aytencargo sigue disponible. |
| D9 | Restauración | Automática al liquidar mora; manual si la suspensión fue manual. |
| D10 | Comisión store | Se retira `store_commission_rate` al cliente. |

## 4. Backend

- Migración `business-commissions-pickup.sql`: campos en `businesses` y `orders`, tablas de cargos,
  pagos y créditos, settings y registro en `db/setup.js`.
- `businessCommissionService`: calcular, generar, cancelar, pagar, saldo, mora y restauración.
- `businessSelfFulfillmentService`: solicitar, aprobar, rechazar, suspender y restaurar.
- `orderCheckoutService`: pickup sin dirección/distancia/repartidor; entrega propia sin comisión al
  cliente; snapshot del 5%.
- `orderService`: genera el cargo al crear y lo revierte al cancelar/no surtir.
- `storeFulfillmentService`: soporta `pickup` (`pending → accepted → delivered`).
- Worker: revisión periódica de cargos vencidos.
- Rutas admin y super para solicitud, permisos, saldo y pagos.
- Notificaciones básicas de solicitud, aprobación, suspensión y pago.

## 5. Frontend

- **Admin → Tienda:** estado de tienda independiente, solicitud, toggles de entrega propia/pickup,
  saldo pendiente y vencimiento.
- **Super admin:** acciones para aprobar/rechazar/suspender/restaurar y registrar pagos, con saldo.
- **Paso de entrega:** opción pickup; al elegirla no pide dirección ni repartidor.
- **Checkout:** pickup sin envío, sin dirección y pago en tienda.
- **Pedidos:** flujo pickup en panel del negocio, tarjetas, progreso y confirmación.

## 6. Pruebas

- Unitarias: cálculo, redondeo, cancelación, pagos FIFO y saldo.
- Integración: solicitud/aprobación, pickup, cargo al crear, reversión, pagos, suspensión
  automática/manual, restauración, entrega propia sin comisión al cliente y Aytencargo intacto.
- Actualizar pruebas de venta directa, checkout y settings.
- Lint, Jest, build y health checks.

## 7. Criterios de aceptación

- [ ] El negocio solicita y el super admin aprueba la tienda independiente.
- [ ] Pickup omite dirección, repartidor y envío.
- [ ] Entrega propia y pickup no cobran comisión al cliente.
- [ ] Cada pedido propio/pickup genera 5% de cargo al negocio.
- [ ] Cancelar/no surtir revierte el cargo.
- [ ] El super admin registra pagos y ve saldo.
- [ ] La mora suspende entrega propia/pickup y se restaura al pagar.
- [ ] Aytencargo conserva su modo de comisión.
- [ ] Lint, build y tests pasan.
