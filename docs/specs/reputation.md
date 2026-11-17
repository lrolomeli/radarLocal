# Sistema de reputación: puntaje, niveles, fraude y suspensiones

> **Legacy:** la app ya no usa niveles, saldos, límites de compra ni el candado de reputación.
> Este documento se conserva por historial; la señal pública actual son las **reseñas** y la
> suspensión manual por términos. La migración destructiva de tablas/columnas queda pendiente.

Documento de referencia del sistema de reputación de Aytencargo. Cubre los dos saldos independientes, la curva de niveles, el proceso de reporte de fraude/devolución y las suspensiones.

## 1. Dos saldos independientes

| Saldo | Campo | Se modifica | Efecto |
|---|---|---|---|
| **Positivos** | `users.reputation_points` | `+$1` de la base de reputación por pedido **entregado** | Nivel y **límite de compra** |
| **Negativos** | `users.reputation_negative_points` | Reportes de fraude **completados** | **Suspensión de la cuenta** |

- **Nunca se restan entre sí.** Una cuenta puede tener puntos positivos y negativos a la vez; cada uno opera por separado.
- Los positivos **solo** se acreditan al pasar el pedido a `delivered` (nunca al cancelar, modificar ni marcar `unfulfilled`).

## 2. Puntaje y niveles (positivos)

- 1 punto = **$1** de la **base de reputación** del pedido entregado (`orders.reputation_amount`), que es el **subtotal de productos base** (sin servicio ni envío).
- Nivel por **umbral acumulado geométrico**: nivel `n` se alcanza con `basePoints · growthFactor^(n-1)` puntos. Default `25 · 2^(n-1)` → nivel 1 a 25, 2 a 50, 3 a 100, 4 a 200, 5 a 400…
- Configurable con `reputation_base_points` y `reputation_points_growth`. Sin tope de nivel.
- `reputationLimit` (fórmula, sin cambios): `min(1000, 125 + 25 · (nivel·(nivel+1)/2))`. Es un tope sobre el **saldo pendiente acumulado** (pedidos activos sin pagar + subtotal nuevo), no por pedido. Tope duro $1000.
- El detalle de reglas de backend vive en `docs/rules/backend-rules.md`.

## 3. Reputación negativa y suspensión

Los puntos negativos **no reducen** los positivos. Su único objetivo es **suspender la cuenta**, temporal o permanentemente. Se derivan de la cantidad de **reportes de fraude completados** (ver §4):

| Puntos negativos vigentes | Estado |
|---|---|
| 0 | Cuenta activa |
| 1 | **Suspendida 1 semana** desde que se completó el reporte |
| ≥ 2 | **Suspendida permanentemente** |

- **Historial:** cada reporte queda registrado en `fraud_reports` y **nunca se borra**. Los puntos negativos son **definitivos e irrevocables**: una vez que el repartidor devuelve el producto en oficinas, la sanción no se puede quitar.
- La suspensión temporal **expira sola**: se evalúa al leer (middleware y `/me`), no requiere tarea programada. El punto sigue registrado; solo expira la suspensión de la semana.

### Suspensión manual (super admin)
El super admin puede suspender o desbloquear una cuenta desde la tab **Usuarios** (`/super/usuarios`) sin depender de un reporte de fraude. La acción exige TOTP, motivo y duración (temporal en días o permanente). No modifica `reputation_negative_points` ni el historial de reportes.

- No se puede suspender a sí mismo ni a otro super admin.
- La suspensión temporal usa `suspended_until` y expira sola con la misma evaluación lazy que el flujo de fraude.
- El desbloqueo limpia `suspended`, `suspension_reason`, `suspended_until` y `suspended_permanent`.
- No envía correo automático al usuario.

### Efecto de la suspensión en la cuenta
- **Permite** iniciar sesión y consultar `/me` (para ver el estado en "Mi cuenta").
- **Bloquea** crear, modificar y cotizar pedidos (`quote`/`create`/`update`), a nivel middleware (`requireNotSuspended`) y servicio.
- **Permite** cancelar pedidos existentes (para que el usuario pueda limpiar pedidos pendientes).
- Al completarse un reporte que genera suspensión se envía **correo** al cliente.

## 4. Reporte de fraude y devolución

Un pedido fraudulento se gestiona en dos pasos; el cliente **solo se sanciona** cuando la devolución se completa en oficinas.

1. **Reportar fraude** (repartidor, pedido en `arrived`):
   - Requiere **descripción** y **al menos una captura** (hasta 5) del intento de contacto por WhatsApp.
   - El pedido pasa a `unfulfilled` con motivo "Reporte de fraude, pendiente de devolución". **El stock NO se restaura.**
   - Se crea la **tarea de devolución** (`fraud_reports.status = pending_return`). Sin sanción al cliente ni pago al repartidor todavía.
2. **Entregar en oficinas de Aytencargo** (repartidor):
   - El repartidor lleva el producto a las oficinas; ahí **le entregan el código del pedido** (`orders.delivery_code`, el mismo de la compra, visible para el super admin).
   - El repartidor **ingresa el código** para completar. Si coincide → `completed`:
     - **Cliente:** se registra el punto negativo y se recalcula la suspensión (1 semana / permanente).
     - **Repartidor:** recibe el **pago completo** (`delivery_fee` + `driver_commission_share% × commission_amount`, el mismo esquema de una entrega normal) y **+1 punto** de reputación.

3. **Si no devuelve a tiempo** (expiración por `driver_return_timeout_days`, default 3):
   - `failed`: **no** se paga al repartidor, **no** se sanciona al cliente y el repartidor **pierde 1 punto** de reputación (con **bloqueo** si llega a nivel 0, igual que un rechazo).
   - Se notifica por correo al repartidor.

Un pedido solo puede tener un reporte. El punto es definitivo: no existe revocación.

Las devoluciones se llevan a la **oficina de Aytencargo**, cuya dirección y coordenadas
configura el super admin (`office_address`, `office_latitude`, `office_longitude`). El
repartidor la ve con enlace al mapa en la pestaña Devoluciones y en el modal de reporte.

## 5. Pedidos estancados

Un pedido activo **sin cambio de estado** durante más de `driver_stall_timeout_minutes`
(default 30) se considera estancado:

- Aplica a `accepted`, `at_store` y `on_the_way`. **No aplica a `arrived`** (ahí vive el flujo
  de fraude/devolución).
- Al expirar: el pedido se **libera a `pending`** (queda disponible para otro repartidor) y el
  repartidor **pierde 1 punto** (con bloqueo si llega a nivel 0), igual que un rechazo.
- La evaluación es **lazy**: corre al leer `driver/me`, pedidos disponibles o pedidos activos.
- Se notifica por correo al repartidor (`driver_order_expired`).

## 6. Dónde se ve

- **Cliente** (`AccountPage`): si `negative_points > 0`, una **barra roja a ancho completo** (sin proporción) con el conteo y la consecuencia (suspendido hasta {fecha} / permanente / reporte expirado). No muestra historial.
- **Repartidor** (`ActivePage` + pestaña **Devoluciones**): botón "Reportar pedido fraudulento" en el domicilio y lista de devoluciones con el campo del código.

## 7. Configuración

| Setting | Default | Uso |
|---|---|---|
| `reputation_base_points` | 25 | Puntos del nivel 1 |
| `reputation_points_growth` | 2 | Factor geométrico de umbrales |
| `reputation_base_limit` | 125 | Límite del nivel 0 (**editable por super admin**) |
| `reputation_limit_step` | 25 | Escalón del límite por nivel (fijo) |
| `reputation_max_order` | 1000 | Tope del límite de compra (**editable por super admin**) |
| `driver_return_timeout_days` | 3 | Días para devolver en oficinas |
| `driver_stall_timeout_minutes` | 30 | Minutos sin avance antes de liberar y penalizar |
| `office_address` | `''` | Dirección de la oficina de Aytencargo |
| `office_latitude` / `office_longitude` | `''` | Coordenadas de la oficina |

El super admin edita el **límite inicial del nivel 0** y el **tope máximo de compra** desde
Ajustes (`PUT /api/_super/settings`, campos `reputation_base_limit` y `reputation_max_order`);
el escalón por nivel (`reputation_limit_step`) queda fijo en 25. El límite inicial no puede
superar el tope máximo (se rechaza con `invalid_reputation_limits`).

## 8. Nivel y reputación del repartidor

Son dos métricas independientes:

| Métrica | Campo | Cambia con | Efecto |
|---|---|---|---|
| **Nivel** | `drivers.level_points` | Puntos por entrega, penalizaciones y devoluciones | Prestigio e insignias |
| **Reputación** | `driver_ratings` + agregados | Calificaciones 1–5; −0.5 por devolución fallida | Elección del cliente |

### Nivel

- Umbral acumulado: `T(n) = 20n + 2n²`.
- Ejemplos: nivel 1 = 22, 5 = 150, 10 = 400, 50 = 6 000, 150 = 48 000.
- El tope 150 es interno; la UI solo muestra el nivel actual y cuánto falta para el siguiente.
- Puntos por entrega: `estrellas × 4 × factor_tiempo`, desde `accepted_at` hasta `delivered_at`.
- Factores: ≤20 min 1.5; ≤35 min 1.25; ≤50 min 1; ≤70 min 0.75; >70 min 0.5.
- Sin calificación se asumen 5 estrellas.
- Al calificar después se recalcula la entrega y se ajustan los puntos.
- Rechazo/estancamiento: −20 puntos.
- Devolución fallida: −40 puntos y −0.5 de reputación.
- No hay bloqueo automático por nivel ni reputación.
- Nivel y reputación **no impiden recibir solicitudes**.

### Reputación

- Promedio de calificaciones reales de clientes.
- Una calificación por pedido entregado, solo el cliente dueño, con comentario opcional.
- `rating_average = max(0, rating_sum / rating_count − 0.5 × reputation_penalty_count)`.
- Sin calificaciones se muestra **“Nuevo”**.
