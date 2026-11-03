# Plan: modelo de efectivo y monetización (repartidores y negocios)

> **Estado:** Pendiente — parcialmente sustituido. La comisión al cumplidor (5% a repartidor o
> negocio) y su ledger viven en `comision-unificada-cumplidor.md`. Este documento conserva las
> fases de crédito, cobro al repartidor y cobertura.

## 1. Contexto

Aytencargo hoy opera **solo con efectivo** y el modo de comisión default es `driver_risk`:
en pedidos Aytencargo la plataforma cobra **0%**; el repartidor cobra el envío más un
porcentaje de riesgo (`README.md:52-56`). La comisión a negocios existe pero está en **0%**
por defecto y solo aplica a tienda independiente/pickup (`settingsRepository.js:12`).

El repartidor **adelanta el costo de los productos al negocio** al recoger y luego cobra al
cliente en efectivo. La plataforma no toca el dinero de los productos y hoy no tiene ledger
de deudas ni saldos de repartidor.

El objetivo es, en este orden:

1. **Validar que la demanda es real** (sin cobrar).
2. Definir si el modelo es rentable y cómo monetizarlo.
3. Crecer cobertura sin detener el servicio.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Prioridad | Validar demanda antes de cobrar o construir |
| D2 | Cobro durante la validación | **Ninguno**; se usa facturación en sombra |
| D3 | Método de pago inicial | **Efectivo** |
| D4 | Primer pagador futuro | **Repartidor**: 10% de sus ganancias |
| D5 | Forma de cobro al repartidor | Acumulado por pedido entregado, **cobro mensual variable**; sin pedidos, sin cargo |
| D6 | Negocios con contrato | El negocio define sus precios y paga **3% de cada venta**, facturado mensual |
| D7 | Negocios sin contrato | **No pagan comisión**; la plataforma aplica un **markup** sobre el precio base |
| D8 | Relación 3% vs. markup | Son **alternativas**: un negocio está en un modelo u otro, no se suman |
| D9 | Quién remite el markup en efectivo | El **repartidor**, junto con su 10%, en el estado de cuenta |
| D10 | Crédito futuro al repartidor | Lo fondea **Aytencargo** |
| D11 | Base del 10% | Ganancias totales de la entrega (`delivery_fee + comisión compartida`); en `driver_risk` la comisión es 0, así que equivale al envío |
| D12 | Pago en línea | Futuro lejano; solo cuando el volumen justifique las comisiones de pasarela |

## 3. Flujo del dinero

### 3.1 Hoy (validación)

1. El cliente pide y paga **efectivo al recibir**.
2. El repartidor paga al negocio el costo de los productos al recoger.
3. El cliente paga al repartidor productos + envío.
4. Aytencargo **no cobra nada**; solo registra pedidos y ganancias.

### 3.2 Futuro: negocio con contrato (3%)

1. El negocio define sus precios.
2. El cliente paga precio + envío en efectivo al repartidor.
3. El repartidor paga al negocio el precio de los productos.
4. Aytencargo factura al negocio **3% del subtotal**, mensual.
5. El repartidor paga a Aytencargo **10% de sus ganancias**, mensual variable.

### 3.3 Futuro: negocio sin contrato (markup)

1. El negocio define su precio base.
2. Aytencargo muestra `precio público = ceil(precio base × (1 + markup%))`.
3. El cliente paga el precio público + envío en efectivo al repartidor.
4. El repartidor paga al negocio el precio base y se queda temporalmente con el markup.
5. El repartidor remite a Aytencargo el **markup recaudado + su 10%**, mensual.

Fórmulas:

```text
comisión repartidor = ceil(ganancias_totales × 10 / 100)
precio público      = ceil(precio_base × (1 + markup / 100))
markup recaudado    = (precio_público − precio_base) × cantidad
total a remitir     = comisión repartidor + markup recaudado
```

### 3.4 Crédito futuro (Aytencargo fondea)

1. Aytencargo adelanta el costo de los productos para que el repartidor no use su efectivo.
2. El repartidor cobra al cliente y repaga el adelanto + comisión.
3. El límite de crédito depende de nivel, reputación e historial.
4. Aytencargo asume el riesgo de impago; requiere reserva y política de cobranza.

## 4. Fase 0 — Validar demanda sin cobrar (ahora)

**Duración:** 2–4 semanas. **Alcance:** una zona. **Código:** ninguno.

### 4.1 Facturación en sombra

Como no se quiere cobrar todavía, se usa **facturación en sombra**: al cierre de cada
semana se calcula en una hoja de cálculo cuánto *habría* pagado cada repartidor (10%) y cada
negocio (3% o markup), se muestra el estado de cuenta simulado y se mide su reacción. **No
se cobra.**

> **Ledger manual:** es simplemente ese registro en hoja de cálculo (repartidor, pedido,
> ganancia, comisión acumulada, pagos). No requiere código. En esta fase solo se usa para la
> simulación.

### 4.2 Métricas

| Hipótesis | Métrica | Umbral propuesto |
|---|---|---|
| Demanda real | Pedidos/día sostenidos | ≥10 durante 2 semanas |
| Recompra | Clientes con 2+ pedidos en 30 días | ≥30% |
| Oferta suficiente | Tasa de aceptación | ≥80% |
| Asignación | Pedidos asignados en <15 min | ≥90% |
| Efectivo | Incidentes de cobro / pedidos | <2% |
| Negocios | Pedidos surtidos / negocios activos | ≥90% |
| Retención de repartidores | Repartidores activos al final del piloto | ≥70% |
| Aceptación del cobro | Repartidores/negocios que aceptan la factura simulada | ≥70% |

### 4.3 Criterios go/no-go

- **Go:** se cumplen demanda, recompra, oferta y aceptación del cobro simulado.
- **Ajustar:** falla una métrica; se corrige zona, precios, reclutamiento o propuesta.
- **No-go:** falla demanda o aceptación del cobro; no se construye la Fase 1.

### 4.4 Entregables

- Reporte del piloto con métricas semanales.
- Estados de cuenta simulados por repartidor y negocio.
- Recomendación go/no-go y ajustes al modelo.

## 5. Fase 1 — Construir el cobro, apagado (solo si hay go)

Se implementa con tasas en **0** y flags desactivados; se activa después.

### 5.1 Comisión al repartidor (10%)

- Settings: `driver_fee_rate` (default 10), `driver_fee_grace_days` (default 7),
  `driver_fee_credit_limit` (default sugerido $300–500), `driver_fee_block_enabled`.
- Snapshot en `orders`: `driver_fee_rate` y `driver_fee_amount`.
- Cargo al pasar a `delivered`, idempotente (índice único por `order_id`). Cancelados y no
  surtidos no generan cargo.
- Tablas `driver_fee_charges` y `driver_fee_payments`, replicando el patrón FIFO de
  `businessCommissionService.js`.
- Estado de cuenta por mes calendario, vencimiento y mora.
- Límite de deuda: al excederlo, se dejan de ofrecer pedidos (configurable).

### 5.2 Negocios con contrato (3%)

- Campo de modelo de facturación del negocio: `commission` (contratado) o `markup` (no
  contratado).
- Extender `business_commission_charges` para aplicar el 3% a **todos los pedidos** del
  negocio contratado, no solo a tienda/pickup.
- Facturación mensual con días de gracia; suspensión configurable por mora.

### 5.3 Markup para negocios sin contrato

- Setting `platform_markup_rate` (default sugerido 5%, configurable).
- `public_price` calculado al vuelo; snapshot en el pedido de `base_price`,
  `public_price` y `markup_amount`.
- El repartidor ve claramente: “pagar al negocio”, “cobrar al cliente” y “markup para
  Aytencargo”.
- El markup se acumula como cargo separado en el estado de cuenta del repartidor.

### 5.4 Estado de cuenta del repartidor

Dos líneas separadas:

1. **Comisión Aytencargo (10%)**.
2. **Markup recaudado** (solo pedidos de negocios sin contrato).

Total a remitir = suma de ambas. Pagos se aplican FIFO.

### 5.5 Archivos previstos

| Capa | Archivo |
|---|---|
| Migración | `backend/db/migrations/driver-fees.sql`, `backend/db/migrations/business-billing-models.sql` |
| Cálculo | `backend/helpers/pricing.js` (`computeDriverFee`, `computePublicPrice`) |
| Settings | `backend/src/repositories/settingsRepository.js` (`getDriverFeeConfig`, `getMarkupConfig`) |
| Servicio | `backend/src/services/driverFeeService.js` (nuevo) |
| Entrega | `backend/src/services/driverDeliveryService.js` (acumular al pasar a `delivered`) |
| Precios | `backend/src/services/orderPricingService.js`, `orderCheckoutService.js` |
| Resumen | `backend/src/services/driverSummary.js` (pagar al negocio / cobrar al cliente / markup) |
| Rutas | `backend/routes/driver.js`, `backend/routes/super/users.js` o nuevo `drivers.js` |
| UI | `frontend/src/pages/driver/`, `frontend/src/pages/super/UsersPage.jsx` |
| Docs | `README.md`, `docs/rules/backend-rules.md`, `docs/file-inventory.md` |

## 6. Fase 2 — Activar el 10% al repartidor

- Aviso previo y primer mes sin bloqueo; después mora y límite de deuda.
- Cobro mensual variable: sin pedidos, sin cargo.
- Medir churn y ajustar la tasa si la oferta se cae.

## 7. Fase 3 — Activar modelos de negocio

1. Primero contratos con 3% (negocios que aceptan y firman).
2. Después markup a los no contratados.
3. El 3% y el markup son alternativas, no se suman.
4. Medir percepción de precio y quejas antes de subir el markup.

## 8. Fase 4 — Cobertura sin detener el servicio

- Escalar por **celdas** (zona + cluster de negocios), no en todo el mapa.
- Disparadores de saturación: pedidos por repartidor activo, aceptación <80%, pedidos sin
  asignar >15 min, tiempo de entrega.
- Reclutar 1.5× la demanda estimada antes de abrir una celda.
- No pausar el servicio: se congela el alcance geográfico, no la operación.

## 9. Fase 5 — Crédito al repartidor (Aytencargo fondea)

- Línea de crédito para que el repartidor no adelante productos.
- Límite por nivel, reputación e historial.
- Recuperación contra el efectivo cobrado y el estado de cuenta.
- Política de impago: bloqueo, garantía/depósito, cobranza y reserva contable.
- Requiere revisión legal/contable antes de operar.

## 10. Fase 6 — Pago en línea (futuro lejano)

- Permite retener comisión y markup en la fuente y elimina el efectivo.
- Solo cuando el volumen justifique las comisiones de pasarela.

## 11. Economía de ejemplo

| Concepto | Cálculo | Resultado |
|---|---|---|
| Envío | $25 por pedido | — |
| Repartidor, 20 pedidos/semana | $25 × 20 | $500/semana |
| Comisión 10% | $500 × 10% | $50/semana (~$200/mes) |
| Negocio contratado, subtotal $150 | $150 × 3% | $4.50/pedido |
| Negocio sin contrato, subtotal $150 | $150 × 5% markup | $7.50/pedido |
| Repartidor, 100 pedidos/mes con markup 5% | $750 markup + $250 comisión | **$1,000/mes a remitir** |

El último caso muestra el riesgo: acumular markup y comisión en el repartidor puede volver
la deuda mensual impagable. Por eso el markup debe cobrarse **semanal** o mediante saldo
prepago, no solo mensual.

## 12. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El repartidor no puede adelantar productos | No hay oferta | Crédito de Aytencargo (Fase 5); medir en Fase 0 |
| Impago de la comisión mensual | Pérdida directa | Límite de deuda, depósito, bloqueo de pedidos, reputación |
| Impago del markup recaudado | Pérdida directa | Cobro semanal, saldo prepago, límite y bloqueo |
| Cliente no paga (fraude) | El repartidor ya pagó al negocio | Flujo de fraude actual; evaluar fondo de pérdida |
| Percepción de precios altos por markup | Menos conversión | Medir elasticidad; markup bajo y gradual |
| Crédito fondeado por Aytencargo | Riesgo financiero | Límites, reserva, garantías y revisión legal |
| Cobro mensual variable mal comunicado | Churn | Estado de cuenta claro y aviso previo |

## 13. Decisiones abiertas

| # | Punto | Pendiente |
|---|---|---|
| A1 | Zona y tamaño del piloto | Definir zona, número de repartidores y negocios |
| A2 | Duración del piloto | 2–4 semanas |
| A3 | Markup inicial | Sugerido 5%, confirmar |
| A4 | Condiciones del contrato 3% | Plazo, facturación, mora |
| A5 | Límite de deuda del repartidor | Sugerido $300–500 |
| A6 | Política de crédito | Límite por nivel, garantía, impago |
| A7 | Día de corte y gracia | Sugerido corte mensual y 7 días |

## 14. Criterios de aceptación

- [ ] El plan documenta contexto, decisiones, flujo del dinero y fases.
- [ ] La Fase 0 no requiere código y define métricas y go/no-go.
- [ ] La Fase 1 está especificada a nivel de settings, tablas, servicios, rutas y UI.
- [ ] Los riesgos de efectivo, impago y markup están identificados con mitigaciones.
- [ ] `docs/plans/README.md` referencia este plan.
- [ ] `npm run lint` no aplica (solo documentación).

## 15. Próximos pasos

1. Definir zona, repartidores, negocios y duración del piloto.
2. Ejecutar la Fase 0 con facturación en sombra, sin cobrar.
3. Medir métricas y decidir go/no-go.
4. Si hay go, implementar la Fase 1 con tasas en 0 y activar por etapas.
