# Plan: modal de gestión de negocios en el super admin

> **Estado:** Implementado — commit `78acc0c`

## Contexto

Las cards de `/super/negocios` muestran enlaces y acciones inline (catálogo, publicar,
exención, eliminar). Se quiere el mismo patrón que Usuarios: la card abre un modal de
gestión y solo el nombre/logo llevan a la página pública.

## Decisiones

- Toda la card abre `BusinessActionsModal`.
- Nombre y logo enlazan a `/:slug` solo si el negocio está activo.
- El modal concentra usuarios asignados, publicación, pausa de pedidos, exención de
  reputación, accesos y eliminación.
- Los campos específicos del negocio se siguen editando desde su panel de administración.
- Las acciones se ejecutan al instante; despublicar y eliminar piden confirmación.

## Cambios

### Frontend

- Nuevo `components/super/BusinessActionsModal.jsx` (Sheet).
- Cabecera con logo, nombre, slug y chips de estado.
- Usuarios asignados: listar miembros, asignar usuario existente y quitar miembros.
- Estado: publicar/despublicar, pausar/reanudar pedidos y exención de reputación.
- Accesos: entrar al panel (`/admin/:id/pedidos`) y ver página pública.
- Eliminar negocio con confirmación.
- `BusinessesPage.jsx`: card clickeable con overlay accesible; nombre/logo como links;
  sin acciones inline; estado del negocio seleccionado y diálogos existentes.

### Backend

- `PUT /_super/businesses/:id` acepta `orders_paused` y lo persiste.
- Sin migraciones ni endpoints nuevos: el detalle del negocio ya incluye miembros y las
  acciones de asignar/quitar usuario ya existen.

### Documentación

- Actualizar `docs/rules/design-rules.md` y `docs/file-inventory.md`.

## Criterios de aceptación

- Tocar cualquier parte no interactiva de la card abre el modal.
- Tocar nombre o logo de un negocio activo abre su página pública.
- El modal lista los usuarios asignados y permite asignar/quitar.
- Publicar, despublicar, pausar/reanudar, exención, entrar al panel y eliminar funcionan.
- La card ya no muestra acciones inline.
- Lint, build y pruebas de integración de super negocios pasan.
