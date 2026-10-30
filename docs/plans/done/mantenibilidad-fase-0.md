# Mantenibilidad Fase 0 — Guardrails

> **Estado:** Implementado — commit `f9aca69`

## Contexto

Auditoría de mantenibilidad: la app funciona, pero los cambios dependen demasiado de disciplina humana. No hay tests de frontend, la cobertura no se mide, los warnings de lint no bloquean CI, el runner puede reportar éxito falso y el deploy no verifica salud.

Esta fase no refactoriza reglas de negocio; solo instala la red de seguridad para las fases siguientes.

## Alcance

### 1. Lint bloqueante

- Backend: `lint:ci` con `--max-warnings 0`.
- Frontend: `lint:ci` con `--max-warnings 0`.
- CI usa `lint:ci` en ambos jobs.

### 2. Runner de pruebas confiable

- `scripts/run-all-tests.sh --quiet` debe propagar el exit code de Jest.
- Nunca usar `|| true` alrededor de `npm test`.
- El banner de éxito solo aparece si todos los pasos pasaron.

### 3. Cobertura backend

- Script `test:coverage`.
- `collectCoverageFrom` sobre backend de aplicación, excluyendo migraciones/scripts/tests.
- Umbral global inicial medido y documentado; se irá subiendo por fase.

### 4. Tests frontend

- Vitest + jsdom + React Testing Library.
- Scripts `test` y `test:watch`.
- Primeros tests de lógica pura: unidades, pricing y estados de pedido.
- Un test de `CartContext` para reglas de carrito (otro negocio, máximo de artículos).
- CI ejecuta `npm test` en frontend.

### 5. Deploy seguro

- `git pull --ff-only`.
- `docker compose up -d --build --wait`.
- Smoke check contra el entorno desplegado.
- Backup previo opcional (`RUN_BACKUP=0` para omitirlo).

### 6. Documentación

- Actualizar `docs/commands.md` y la sección de tests del `README.md`.
- Registrar comandos nuevos y modo de fallo del runner.

## Criterios de aceptación

- [x] CI falla con cualquier warning de lint.
- [x] `run-all-tests.sh --quiet` falla si Jest falla.
- [x] Existe reporte de cobertura y umbral reproducible.
- [x] Frontend tiene infraestructura de tests y al menos 8 casos verdes.
- [x] `deploy.sh` espera contenedores sanos y ejecuta smoke check.
- [x] Suite unitaria completa sigue pasando.
