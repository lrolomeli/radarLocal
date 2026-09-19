# Reputación del repartidor, ganancia desglosada y rechazo consciente

> **Estado:** Implementado — commit `46bbc28`.

## Contexto

Al aceptar un pedido el repartidor debe pasar de inmediato a "Mi entrega" con el detalle. El botón "Renunciar" pasa a "Rechazar" y debe confirmarse con un diálogo que advierte que afecta su reputación.

Además el repartidor ahora gana `delivery_fee` + un porcentaje configurable de la comisión de Aytencargo, visible solo para él. Su nivel de reputación determina el monto máximo de ganancia por entrega que puede ver, y un rechazo puede bloquearlo.

## Decisiones

- **Puntos = nivel, tope 11.** `+1` por entrega, `−1` por rechazo (mínimo 0). Un rechazo es significativo.
- **El rechazo cuenta en cualquier estado** (`accepted`, `at_store`, `on_the_way`, `arrived`).
- **Ganancia** = `delivery_fee` + `driver_commission_share% × commission_amount`, con
  `commission_amount = Σ (public_price − price) × qty` guardado como **snapshot** al crear/modificar el pedido.
- **Límite de ganancia por nivel** (filtra las órdenes que ve): 0→20, 1→30, 2→40, 3→50, 4→60,
  5→70, 6→80, 7→90, 8→100, 9→120, 10→150, 11→sin límite.
- **Bloqueo nivel 0**: al bajar a 0 por un rechazo, `blocked_until = now() + driver_block_days`
  (default 2) y se envía notificación por **correo** al repartidor.

## Fases

- **A — Migración `driver-reputation.sql`**: `drivers.reputation_points/reputation_level/blocked_until`,
  `orders.commission_amount`, settings `driver_commission_share`, `driver_block_days`, `driver_max_level`.
- **B — Backend**: helper de nivel/límites, snapshot de comisión, ganancia desglosada,
  filtrado por nivel y bloqueo, penalización/acreditación, correo de bloqueo.
- **C — Frontend**: aceptar navega a Mi entrega, ganancia desglosada y nivel visibles,
  botón "Rechazar" con `ConfirmDialog` destructivo.
- **D — Cierre**: lint, tests, build y docs.

## Criterios de aceptación

- Al aceptar, el repartidor ve la sección Mi entrega con el detalle del pedido.
- El desglose (envío + comisión) es visible solo para el repartidor.
- Un rechazo resta 1 punto/nivel, confirma con diálogo y, en nivel 0, bloquea 2 días con correo.
- Solo se listan órdenes cuya ganancia total no supera el máximo del nivel.
- `npm run lint`, `npm test` y `npm run build` pasan.
