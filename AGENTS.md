# Guía para Vibe Coding

## Qué es este documento

Esta es la **guía de referencia rápida** para trabajar en `radar` como agente. NO es un backlog de features ni un plan de implementación. Solo contiene:

1. **Reglas universales** que aplican a cualquier trabajo en el proyecto.
2. Un **índice de documentación** para saber qué leer según el objetivo de la sesión.

Las reglas particulares de cada funcionalidad viven dentro de su propia documentación (ver tabla). Este documento no las repite.

> **Repo independiente:** `radar/` es su propio repositorio git, separado de `ecomdelivery/` (la app de delivery). Los commits de este proyecto se hacen **dentro de `radar/`**. Verifica con `git rev-parse --show-toplevel` antes de commitear.

### La documentación es un árbol de decisión

La documentación se navega como un grafo/árbol donde cada nodo es un documento. Cada decisión en el camino filtra el siguiente nodo: ¿backend o frontend? ¿deploy o código? ¿esta funcionalidad u otra? Las opciones no son binarias — son las que correspondan al objetivo.

- **Entrar en contexto es barato**: nunca se lee más de lo necesario — solo los nodos del camino que aplique.
- **Actualizar es preciso**: después de trabajar en algo, se actualiza la documentación del/los documento(s) recorrido(s). No se toca el resto.
- **Crecer es consistente**: un nuevo tema solo implica crear su documento y agregarlo como opción en el nodo correspondiente.

## Reglas universales

Reglas que aplican a **cualquier** conversación o cambio, sin importar la capa o funcionalidad:

- **Siempre preguntar al usuario** qué quiere trabajar antes de empezar.
- **No asumir tareas** ni planear features basándose en este documento. Cada cambio, bugfix o funcionalidad se discute primero con el usuario.
- **No leas toda la documentación antes de cada sesión.** Consulta únicamente los documentos relevantes para el objetivo de la sesión usando la tabla de abajo.
- **Actualiza la documentación si existen cambios** — pero solo la documentación consultada/revisada para esa funcionalidad. Si trabajaste en X, actualiza el/los doc(s) de X; no toques el resto.
- **`npm run lint` debe pasar** antes de commit — 0 warnings. **Preguntar al usuario antes de ejecutar.**
- **No hacer commit automáticamente** — preguntar al usuario antes.
- **Skip CI por defecto** — usar `[skip ci]` en el mensaje del commit a menos que el usuario especifique lo contrario.
- **Ejecutar las pruebas** antes de commit o merge con `./scripts/run-all-tests.sh unit` (backend lint + Jest, frontend tests + lint + build, health checks). **Preguntar al usuario antes de ejecutar.**
- **Todo cambio grande requiere un plan** en `docs/plans/`. Antes de implementar, crear `docs/plans/pending/<feature>.md` con contexto, decisiones y criterios de aceptación. Al terminar: mover a `docs/plans/done/` y agregar el/los commit(s) SHA. Si se descarta: mover a `docs/plans/deprecated/` con nota de a dónde derivó la decisión. Ver `docs/plans/README.md`.

## Índice de documentación

Tabla de referencia para saber qué documento leer según el objetivo de la conversación.

| Objetivo | Documento a consultar |
|---|---|
| Entrar en contexto general del proyecto (stack, estructura, descripción) | `README.md` |
| Arrancar el proyecto por primera vez | `docs/guides/quick-start.md` |
| Comandos útiles (dev, tests, Docker, super admin, deploy) | `docs/commands.md` |
| Inventario funcional de archivos del proyecto | `docs/file-inventory.md` |
| Reglas específicas de backend (cluster, DB, routing, auth, env vars) | `docs/rules/backend-rules.md` |
| Reputación legacy (retirada; sustituida por reseñas públicas) | `docs/specs/reputation.md` |
| Reglas de diseño UI (tokens `ate-*`, paleta, layout, guards) | `docs/rules/design-rules.md` |
| Historial de planes (implementados, en progreso, pendientes, descartados) | `docs/plans/README.md` |
| Mercado de precios (compras y precios reportados por usuarios) | `docs/plans/pending/mercado-precios.md` |
| Consentimiento y reclamo de perfiles de negocios | `docs/plans/done/reclamo-perfiles-negocios.md` |
| Contratos de API (agrupadores, variantes, solicitudes de pedido libre y chat interno) | `docs/api-contract/groupings.md`, `docs/api-contract/order-requests.md`, `docs/api-contract/chat.md` |
| Estructura de sociedad con socio comercial (fases, figuras, borradores de contrato) | `docs/plans/pending/estructura-socio.md`, `docs/legal/` |
| Roles y responsabilidades (áreas, KPIs, RACI, contratación futura) | `docs/legal/responsabilidades.md` |
| Despliegue y CI (Docker, nginx, GitHub Actions) | `README.md`, `docs/commands.md` |
| Despliegue de radar junto a delivery (dominio, contenedores, proxy) | `docs/plans/pending/dominio-radar.md` |

### Documentación por agregar (nodos futuros)

Existen en `gs-ecom`/`ecomdelivery` pero aún no se portan a `radar`: `architecture.md`, `docs/flows/`, `docs/specs/patterns.md`, `docs/external-services/`, `docs/requirements/`. De `docs/api-contract/` ya existen `groupings.md` y `order-requests.md`. Al crear cada documento, agregar su fila al índice.

## Cómo editar este documento

- Este archivo **solo** contiene reglas universales y el índice de documentación. No agregar reglas particulares de funcionalidades ni de capas (backend, frontend, infra).
- Para agregar documentación nueva: crear el archivo en `docs/` y agregar su fila en el "Índice de documentación".
- Existen dos tipos de reglas:
  - **Universales** (aplican a todo el proyecto en cualquier sesión) → se quedan aquí.
  - **Particulares** (aplican a un dominio, capa o funcionalidad) → viven en su documento específico (`docs/rules/backend-rules.md`, `docs/rules/design-rules.md`, `README.md`, etc.).
- Si descubres que una regla de un doc particular es en realidad universal, muévela aquí y viceversa.
