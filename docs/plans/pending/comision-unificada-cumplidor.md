# Plan: comisión unificada al cumplidor

> **Estado:** Implementado — comisión de Aytencargo al **5%** y comisión de repartidores forzada a
> **5%**. Pendiente de commit.

## 1. Contexto

Aytencargo tiene dos canales de cumplimiento: pedidos con repartidor de la plataforma
(`aytencargo`) y pedidos autogestionados por el negocio (`store`/`pickup`). Hoy la comisión
no es comparable: en `driver_risk` la plataforma cobra 0% y el repartidor suma un porcentaje
de “riesgo”; en autogestión el negocio acumula un cargo configurable (hoy 0%).

Se quiere una sola regla: **la comisión de Aytencargo se cobra al cumplidor** —repartidor en
Aytencargo, negocio en autogestión— sobre el subtotal de productos, y el cliente paga todo.
La tasa arranca en **0%** y se activará en una fase posterior.

## 2. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Base de la comisión | Subtotal de productos (`S`) |
| D2 | Pagador | Cumplidor: repartidor o negocio |
| D3 | Tasa de Aytencargo | **5% activa** |
| D4 | Momento del cargo | Al entregar |
| D5 | Cobro | Efectivo: acumulado mensual; en línea: inmediato (futuro) |
| D6 | Línea al cliente | “Servicio” = envío + comisión del repartidor; “Comisión Aytencargo” = P |
| D7 | Mora | Suspensión de la cuenta del cumplidor |
| D8 | Autogestión | Se mantiene; requiere aprobación del super admin |
| D9 | Modo `platform` | Se retira; solo queda el modelo del repartidor |
| D10 | `store_commission_rate` | Se retira |
| D11 | Comisión del repartidor | **5% forzado para todos** (migración) |

## 3. Fórmulas

```text
S = subtotal de productos
D = envío del repartidor (tramos/km) o del negocio (autogestión)
C = comisión del repartidor (porcentaje que él define sobre S)
Servicio = D + C (Aytencargo) | D_negocio (autogestión)
P = ceil(S × platform_fee_rate / 100)
Total cliente = S + Servicio + P
```

## 4. Backend

- Migración `platform-fee.sql`: `orders.service_amount`, `platform_fee_rate/amount`,
  `fulfiller_type/id`; `platform_fee_charges`/`platform_fee_payments`;
  `businesses.commission_blocked`, `drivers.commission_blocked`; settings
  `platform_fee_rate=5`, `platform_fee_grace_days=7`, `platform_fee_auto_suspend=1`.
- Migración `platform-fee-rate-5.sql`: activa `platform_fee_rate=5`, fija el default de
  `drivers.risk_fee_pct` en 5 y actualiza a 5 a todos los repartidores.
- `platformFeeService`: cargo al entregar, cancelación, ledger FIFO, pagos, mora y
  suspensión/reactivación.
- `orderCheckoutService`: calcular Servicio y P para ambos canales.
- `orderService`/`driverDeliveryService`/`storeFulfillmentService`: crear cargo al entregar.
- `settingsRepository`: `getPlatformFeeConfig`.
- Rutas: ledger y pagos por negocio y por repartidor; settings con la tasa única.
- Worker: revisión de mora.

## 5. Frontend

- Checkout: Productos, Servicio, Comisión Aytencargo.
- Repartidor: “Servicio” (envío + comisión) y estado de cuenta.
- Negocio: estado de cuenta de la comisión.
- Super admin: tasa única, ledger y pagos por cumplidor.

## 6. Criterios de aceptación

- [x] La comisión de Aytencargo es 5% y se cobra al cumplidor.
- [x] Los pedidos guardan snapshots de Servicio y Comisión.
- [x] Al entregar se crea un cargo idempotente.
- [x] Cancelados, no surtidos y fraude no generan cargo.
- [x] El ledger muestra cargos, pagos y saldo por cumplidor.
- [x] La mora suspende la cuenta y el pago la reactiva.
- [x] Repartidor y negocio usan la misma tasa y base.
- [x] Tests y lint pasan.
