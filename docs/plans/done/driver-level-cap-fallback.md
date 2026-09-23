# Plan: relajar el tope de ganancia si no hay repartidores de mayor nivel en la zona

> **Estado:** Implementado — commit `dc6a4ae` (repo `ecomdelivery`).

## 1. Contexto

Cada nivel de repartidor tiene un tope de ganancia (`MAX_EARNINGS_BY_LEVEL`, 20→∞). El único lugar que aplicaba el tope era el listado `driverService.listAvailable` (`if (summary.earnings <= maxEarnings)`); `acceptOrder` no lo valida. Se quiere que los repartidores de nivel bajo puedan ver/tomar pedidos de mayor ganancia cuando no hay repartidores de mayor nivel activos en la zona del pedido.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Evaluación | Por pedido: ¿hay un repartidor de mayor nivel activo+disponible dentro del radio del pedido? |
| D2 | "Activo" | Activo y disponible, no bloqueado |
| D3 | Efecto | Si no hay, sin tope; si hay, `maxEarningsForLevel(nivel)` |
| D4 | `driver/me` | `max_earnings: null` si no hay ningún repartidor de mayor nivel activo (global); el frontend muestra "cualquier monto" |
| D5 | `acceptOrder` | No valida el tope (como antes) |

## 3. Cambios

- `driverRepository.listNotifiable`: agrega `reputation_points, blocked_until`.
- `driverService`: helpers `isBlockedRow`, `higherLevelDrivers`, `hasHigherInZone`; `listAvailable` relaja el tope por pedido; `getProfile` devuelve el tope efectivo.
- Tests en `driver-accept.test.js`: tope con senior en zona, relajado sin senior / senior fuera de zona, `max_earnings` del perfil.
- Docs: `backend-rules.md`, `file-inventory.md`.

## 4. Criterios de aceptación

- [x] Con un repartidor de mayor nivel activo en la zona, el de nivel bajo no ve el pedido que supera su tope.
- [x] Sin repartidores de mayor nivel en la zona, el de nivel bajo sí ve y puede tomar el pedido.
- [x] `driver/me` devuelve `max_earnings: null` cuando no hay repartidores de mayor nivel activos.
- [x] `./scripts/run-all-tests.sh unit` pasa.
