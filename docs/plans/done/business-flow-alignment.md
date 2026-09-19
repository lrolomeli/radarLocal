# Alineación del flujo de negocio (comisión, envío, reputación, reparto)

> **Estado:** Implementado — commits `0f1afeb`, `3101732`, `4e98de6`, `e477e3a`.

## Contexto

El flujo del negocio descrito por el usuario define: alta de producto con precio/unidad, comisión global sobre el precio, catálogo público con precio ajustado, pedido del cliente, envío compuesto, reputación del cliente con límite por orden, y el ciclo completo del repartidor con código de entrega.

Se auditó la app y se detectó que varias piezas no existen o difieren del flujo. Este plan implementa la alineación por etapas.

## Checklist de hallazgos

| # | Punto | Estado inicial |
|---|---|---|
| 1 | Alta de producto con precio y unidad | Implementado |
| 2 | Comisión 5% con techo, precio público entero | Falta |
| 3 | Catálogo público con precio ajustado | Falta |
| 4 | Pedido del cliente y subtotal | Parcial (precio sin comisión) |
| 5 | Envío: 1$/25 m + 1$/producto (2$/kg) | Falta (hoy plano) |
| 6 | Reputación: puntos/niveles, tope 1000/orden | Falta |
| 7 | Modal al exceder límite | Falta |
| 8 | Confirmar orden | Implementado |
| 9 | Modal pre-confirmación | Falta |
| 10 | Modal post-confirmación con código y enlace | Parcial |
| 11 | Card del repartidor: reputación, distancias, ganancia | Parcial |
| 12 | Ocultar datos del cliente hasta aceptar | Parcial |
| 13 | Repartidor: máximo 1 orden activa | Falta |
| 14 | Estados progresivos del reparto | Falta |
| 15 | Código del cliente al entregar | Falta |

## Decisiones

- **Comisión global configurable** (setting `commission_rate`, default 5).
- **Precio base + precio público** en `products`: `price` = base (negocio), `public_price` = `ceil(price * (1 + rate/100))`. El admin/CSV/IA siguen operando sobre `price`; catálogo y órdenes usan `public_price`.
- **Redondeo** con techo a entero, protegiendo el error de punto flotante (redondear a 6 decimales antes de `ceil`).
- **Envío** = `ceil(distancia_m / 25)` + `Σ (unit_key === 'kg' ? 2 * cantidad : 1 * cantidad)`.
- **Ganancia del repartidor** = 100% del `delivery_fee`.
- **Reputación**: puntos = subtotal de productos, acreditados **solo al entregar**; `nivel = floor(puntos / 100)` sin tope; límite por orden = `min(1000, 125 + 25 * (1 + 2 + ... + nivel))`; tope duro 1000.
- El **código de entrega** se genera al crear la orden y se valida al completar la entrega.

## Fases

### Fase 1 — Precios y comisión (puntos 2, 3)
- Migración `pricing-commission.sql`: setting `commission_rate` + `products.public_price` + backfill.
- `helpers/pricing.js` con `computePublicPrice`.
- `productService`: calcula `public_price` en create/update/import (catálogo, CSV, IA, batch).
- `storefrontService` y `orderService` leen `public_price`.
- Super admin: `GET/PUT /api/_super/settings` con recompute de todos los `public_price`; página "Ajustes".
- Tests de ceiling y precios públicos.

### Fase 2 — Envío por distancia y productos (punto 5)
- `computeDeliveryFee({ distanceKm, items })` en `orderService`.
- Settings de tarifas; carrito deja de estimar sin dirección y checkout usa el quote.

### Fase 3 — Reputación (puntos 6, 7)
- Migración `reputation.sql`; acreditación al entregar; validación server-side; exposición en `/me`; modal en carrito.

### Fase 4 — Confirmación (puntos 9, 10)
- Modal pre-confirmación; `orders.delivery_code`; modal post-confirmación con código; código visible en Mis pedidos.

### Fase 5 — Flujo del repartidor (puntos 11–15)
- `driverService`: ganancia, distancias, reputación, ocultar datos del cliente; regla 1 orden activa; estados `at_store`/`on_the_way`/`arrived`; unfulfilled por repartidor; verificación del código.

## Progreso

- **Fase 1 — Precios y comisión**: implementada — commit `0f1afeb`.
- **Fase 2 — Envío por distancia y productos**: implementada — commit `3101732`.
- **Fase 3 — Reputación**: implementada — commit `4e98de6`.
- **Fase 4 — Confirmación**: implementada — commit `e477e3a`.
- **Fase 5 — Flujo del repartidor**: implementada — commit `e477e3a`.
- Pruebas finales y cierre: `./scripts/run-all-tests.sh unit` en verde (backend lint+Jest, frontend lint+build, health checks).

## Criterios de aceptación

- Precio público siempre entero con techo; cambiar la comisión recalcula el catálogo.
- Envío compuesto calculado en el servidor y mostrado en checkout.
- El pedido se bloquea si el subtotal supera el límite de reputación, con modal explicativo.
- El repartidor no puede tomar más de una orden y solo ve datos del cliente tras aceptar.
- La entrega solo se cierra con el código correcto, siguiendo los estados progresivos.
- `npm run lint` y `./scripts/run-all-tests.sh unit` pasan.
