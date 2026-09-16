# Plan: Documentación de ecomdelivery (AGENTS.md + docs + infra de agentes)

> **Estado:** Implementado — pendiente de commit (mover a `done/` y anotar SHA).

## 1. Contexto

`ecomdelivery` es la plataforma de delivery multi-negocio ("Ay! Te Encargo Delivery"),
construida como **repo git independiente** anidado en `gs-ecom/` (excluido por el
`.gitignore` de gs-ecom, entrada "Sister project"). Su implementación completa
(fases 0–12) está documentada en `docs/plans/done/ecomdelivery.md`.

Hasta ahora `ecomdelivery/docs/` y `ecomdelivery/scripts/` están vacíos: no existe
guía de trabajo para agentes, inventario funcional de archivos, comandos, reglas de
backend/diseño ni historial de planes propio. `gs-ecom` sí tiene ese sistema,
encabezado por `VCG.md`.

## 2. Objetivo y alcance

Portar a `ecomdelivery` el sistema de documentación "enfoque" de gs-ecom:

- `AGENTS.md` (espejo de `VCG.md`): reglas universales + índice de documentación.
- `docs/file-inventory.md`: inventario funcional de todos los archivos.
- `docs/commands.md`: comandos de desarrollo, tests, Docker, super admin.
- `docs/rules/backend-rules.md` y `docs/rules/design-rules.md`.
- `docs/guides/quick-start.md`.
- `docs/plans/` propio (README + `pending/`, `in_progress/`, `done/`, `deprecated/`),
  con copia del plan implementado.
- Infra de agentes: `.opencodeignore` y `.agents/skills/**` (ignorados en git, igual
  que en gs-ecom).

Además, unificar el nombre de la guía de agentes en ambos repos renombrando
`gs-ecom/VCG.md` → `gs-ecom/AGENTS.md` y actualizando todas las referencias.

## 3. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance docs | Enfoque: AGENTS.md + file-inventory + commands + rules + quick-start + plans (sin architecture/api-contract/flows por ahora) |
| D2 | Planes | Propios en `ecomdelivery/docs/plans/` |
| D3 | Trucos a portar | Reglas de trabajo en AGENTS.md, `.opencodeignore`, `.agents/skills` |
| D4 | Rename | `VCG.md` → `AGENTS.md` en gs-ecom y ecomdelivery; actualizar todas las referencias, incluidas las históricas |
| D5 | Artefactos de agentes | Ignorados en git (`.agents/`, `.opencode/`, `.opencodeignore`, `skills-lock.json`), como gs-ecom |

## 4. Entregables

| Archivo | Descripción |
|---|---|
| `ecomdelivery/AGENTS.md` | Reglas universales + índice de documentación (árbol de decisión) + nota de repo anidado |
| `ecomdelivery/docs/file-inventory.md` | Inventario funcional por directorio (backend, frontend, raíz) |
| `ecomdelivery/docs/commands.md` | Dev, tests, lint, build, Docker, `make:superadmin`, CI |
| `ecomdelivery/docs/rules/backend-rules.md` | ESM, sin ORM, cluster, migraciones, layering, auth, errores, env vars |
| `ecomdelivery/docs/rules/design-rules.md` | Tokens `ate-*`, principios UI, guards/routing por rol, split de host |
| `ecomdelivery/docs/guides/quick-start.md` | Puesta en marcha local |
| `ecomdelivery/docs/plans/README.md` + árbol | Estructura de planes |
| `ecomdelivery/docs/plans/done/ecomdelivery.md` | Copia del plan implementado (estado + SHA `9027ddc`) |
| `ecomdelivery/.opencodeignore` | Oculta `node_modules`, `.env`, `dist`, `backups`, logs |
| `ecomdelivery/.agents/skills/**` + `skills-lock.json` | Copia de skills de gs-ecom |
| `ecomdelivery/.gitignore` | Agrega `AGENTS.md`? No — se versiona. Agrega artefactos de agentes |
| `ecomdelivery/README.md` | Sección "Documentación" |
| `gs-ecom/AGENTS.md` | Rename desde `VCG.md` |
| `gs-ecom` referencias | Actualizar menciones a `VCG.md` |

## 5. Criterios de aceptación

- [x] `rg -n "VCG\.md" gs-ecom` no devuelve referencias colgantes.
- [x] `ecomdelivery/AGENTS.md` existe con reglas universales + índice.
- [x] `ecomdelivery/docs/file-inventory.md` cubre backend, frontend y raíz.
- [x] `ecomdelivery/docs/commands.md` documenta dev/tests/lint/build/docker/super admin.
- [x] `docs/rules/backend-rules.md` y `docs/rules/design-rules.md` existen.
- [x] `docs/guides/quick-start.md` permite levantar el proyecto desde cero.
- [x] `docs/plans/` con README + árbol + `done/ecomdelivery.md` (commit `9027ddc`).
- [x] `.opencodeignore` y `.agents/skills/**` presentes; ignorados en git.
- [x] `README.md` enlaza a la documentación.
- [x] Los cambios viven en el repo correcto (ecomdelivery vs gs-ecom).

## 6. Fuera de alcance

- `architecture.md`, `api-contract/`, `flows/`, `specs/patterns.md`, `external-services/`,
  `requirements/` (nodos futuros).
- `scripts/run-all-tests.sh` propio de ecomdelivery.
- Suite `e2e/` de Playwright (mencionada en el plan original, no construida).
