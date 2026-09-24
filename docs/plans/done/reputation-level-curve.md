# Plan: curva de niveles creciente y rediseño del card de reputación

> **Estado:** Implementado — commit `dc5410c`.

## 1. Contexto

La reputación del cliente usaba una progresión plana (nivel = `floor(puntos / 100)`) y el card de "Mi cuenta" mostraba estrellas, puntos, "siguiente nivel" y límite. Se quiere:

- **Curva creciente:** cada nivel exige más puntos que el anterior. Umbral acumulado geométrico: para alcanzar el nivel `n` se necesitan `basePoints · growthFactor^(n-1)` puntos (default `25 · 2^(n-1)` → 25, 50, 100, 200, 400, 800…).
- **Card más claro:** explicar que cada nivel sube el límite de compra, mostrar el nivel actual y una **barra de progreso** con los puntos actuales y la meta del siguiente nivel, manteniendo el límite de compra. Sin estrellas ni puntos sueltos.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Curva | Umbral acumulado `25·2^(nivel-1)` (nivel 1=25, 2=50, 3=100, 4=200, 5=400…), sin tope |
| D2 | Configuración | Settings `reputation_base_points` (25) y `reputation_points_growth` (2); sale `reputation_points_per_level` |
| D3 | Límite de compra | Fórmula sin cambios (`min(1000, 125 + 25·Σ)`), se mantiene |
| D4 | API `/me` | `reputation.{points, level, limit, level_floor, next_level_points, points_to_next_level}` (sale `points_per_level`, entra `level_floor`) |
| D5 | Card cliente | Nivel actual + barra de progreso (`puntos / siguiente nivel pts`) + explicación + límite; sin estrellas |
| D6 | Puntos negativos | Inalcanzables hoy (el backend solo suma); barra secundaria omitida, se conserva el aviso defensivo |

## 3. Cambios

- **Backend**
  - `helpers/reputation.js`: `levelThreshold`, `reputationLevel` por umbrales, `reputationProgress` (`level`, `levelFloor`, `nextLevelPoints`, `pointsToNextLevel`); `reputationLimit` igual.
  - `repositories/settingsRepository.js`: config `basePoints`/`growthFactor`.
  - `db/migrations/reputation-level-curve.sql` (nuevo) + registro en `db/setup.js`.
  - `services/authService.js`: `buildReputation` con `level_floor` y sin `points_per_level`.
  - Tests: `tests/unit/reputation.test.js` reescrito con la nueva curva.
- **Frontend**
  - `pages/AccountPage.jsx`: rediseño del card (nivel, barra de progreso accesible, explicación, límite); se quitan `ReputationStars`/`levelName` de la tarjeta.
- **Docs**: `rules/backend-rules.md`, `rules/design-rules.md`, `file-inventory.md`, `plans/README.md`.

## 4. Criterios de aceptación

- [x] `reputationLevel(25)=1`, `(50)=2`, `(100)=3`, `(200)=4`, `(400)=5`; negativos = 0.
- [x] `/me` expone `level_floor`, `next_level_points` y `points_to_next_level` coherentes con la curva.
- [x] La migración reemplaza la setting vieja sin romper una DB existente.
- [x] El card de Mi cuenta muestra nivel, barra con `puntos / siguiente nivel pts` y límite, sin estrellas.
- [x] `npm run lint`/`build` (frontend) y Jest (backend) pasan.

## 5. Efecto colateral

Al derivarse el nivel de los puntos, algunos saldos altos **bajan** de nivel (p. ej. 1,000 pts: antes nivel 10 con límite $1000 → ahora nivel 6 con límite $800). Los saldos bajos suben (100 pts: nivel 1 → nivel 3). El tope de $1000 se recupera cerca de 5,000 pts.

## 6. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (19 suites, 141 tests).
- La migración `reputation-level-curve` se aplicó correctamente en la DB de prueba.
