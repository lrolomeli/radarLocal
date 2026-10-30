# Orden y visibilidad de negocios en el home

> **Estado:** Implementado — commit `790d5a3`

## Contexto

Hoy el home muestra los negocios activos en tres superficies: el mapa, el carrusel “Cerca de ti” y la sección Productos. Todas se ordenan automáticamente por “abiertos primero, luego distancia”. El super admin no puede ocultar un negocio del home ni fijar prioridades.

Se necesita que el super admin pueda:

1. Ocultar negocios del home sin despublicarlos.
2. Definir el orden completo en que aparecen en el home.

## Decisiones

- **Ocultar solo del home**: el negocio oculto desaparece del mapa del home, del carrusel y de los stacks de Productos, pero sigue visible en `/negocios`, `/mapa` y en el buscador de productos.
- **Orden manual absoluto**: la posición elegida manda siempre. Un negocio cerrado puede quedar arriba de uno abierto.
- **Orden completo de todos los negocios**: todos tienen una posición. Los negocios nuevos entran al final automáticamente.
- **Ocultos conservan su posición**: si se vuelven a mostrar, reaparecen donde estaban.
- **Gestión**:
  - El orden se edita en un modo “Ordenar home” dentro de `/super/negocios`, con flechas arriba/abajo.
  - El switch de visible/oculto vive en el modal de cada negocio (`BusinessActionsModal`).

## Cambios

### Base de datos

- Migración `backend/db/migrations/business-home-order.sql`:
  - `businesses.home_hidden BOOLEAN NOT NULL DEFAULT false`
  - `businesses.home_position INTEGER NOT NULL DEFAULT 0`
  - Backfill determinista por `created_at, id`.
  - Índice para la consulta del home.
- Registro de la migración en `backend/db/setup.js`.

### Backend

- `businessRepository`:
  - `home_hidden` y `home_position` en `BUSINESS_FIELDS`.
  - `create` asigna `MAX(home_position) + 1`.
- `PUT /api/_super/businesses/:id`: acepta `home_hidden`.
- `PUT /api/_super/businesses/home-order`: recibe la lista completa de ids, valida y persiste `0..N-1`.
- `storefrontService`:
  - `listDirectory` acepta `home`; filtra ocultos y ordena por `home_position, id`.
  - `listProductStacks` excluye ocultos y usa el mismo orden.
- `GET /api/businesses?home=1` expone la vista del home.
- Directorio, mapa y buscador no cambian.

### Frontend

- Home consume `directory({ home: true })`.
- `BusinessesPage`: modo “Ordenar home” con flechas arriba/abajo y guardado del orden.
- `BusinessActionsModal`: control “Visible en home”.
- `BusinessStatusChips`: chip “Oculto del home”.
- `businessService.reorderHome(ids)`.

### Pruebas

- Ocultar excluye del home y de stacks, pero no del directorio, mapa ni búsqueda.
- El orden manual se respeta incluso con negocios cerrados.
- Los negocios nuevos quedan al final.
- Validación de payload y permisos del endpoint de orden.

## Criterios de aceptación

- [x] El home respeta el orden manual del super admin.
- [x] Los negocios ocultos no aparecen en ninguna superficie del home.
- [x] Los ocultos siguen visibles en `/negocios`, `/mapa` y búsqueda.
- [x] Los negocios nuevos se agregan al final del orden.
- [x] Un negocio oculto conserva su posición al mostrarse de nuevo.
- [x] `npm run lint` pasa sin warnings.
- [x] Las pruebas de backend pasan.
