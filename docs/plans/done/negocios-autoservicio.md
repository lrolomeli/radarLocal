# Plan: autoservicio de negocios con activación por super admin

> **Estado:** Implementado — commit `b6dbe06`.

## 1. Contexto

Hoy solo el super admin puede crear negocios (`POST /api/_super/businesses`) y asignar
administradores (`POST /api/_super/users/:uid/businesses` con TOTP). Un usuario normal
no tiene forma de solicitar abrir su propio negocio ni de pedir uno adicional si ya
administra otro.

Se requiere que cualquier cuenta autenticada pueda crear su negocio desde el panel de
negocios, quedar como admin, completar todos los datos y enviar la solicitud de
activación. El negocio permanece despublicado hasta que el super admin lo publique.
Solo puede existir una solicitud pendiente por cuenta.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alta | Auto-crear el negocio en estado inactivo (`active = false`) |
| D2 | Rol | El creador queda como `admin` en `business_members` en la misma transacción |
| D3 | Revisión | El super admin solo publica/despublica; no hay aprobación previa a la creación |
| D4 | Solicitud | El propio negocio inactivo con `publication_requested_at` es la solicitud (sin tabla extra) |
| D5 | Límite | Una solicitud pendiente por cuenta, garantizada por índice único parcial |
| D6 | Campos | Formulario completo; mínimos: nombre, slug, categoría y ubicación con pin |
| D7 | Imágenes | Logo/banner opcionales al crear; se suben con los endpoints existentes después del alta |
| D8 | Panel | `/cuenta/negocios` disponible para todos los usuarios logueados, con CTA para crear |
| D9 | Cancelación | El creador puede cancelar su solicitud si el negocio sigue inactivo y sin pedidos |
| D10 | Publicación | Sin TOTP (se mantiene el comportamiento actual de `PUT /_super/businesses/:id`) |

## 3. Flujo

### Usuario

1. Drawer → `Mis negocios` (visible siempre para sesiones iniciadas).
2. Si no tiene negocios, la página muestra el estado vacío y `Crear negocio`.
3. Llena el formulario completo: datos, marca, ubicación, horario y envíos.
4. Con los mínimos completos puede enviar la solicitud.
5. El backend crea el negocio inactivo, asigna al usuario como admin, marca
   `publication_requested_at` y notifica al super admin.
6. El usuario vuelve a `/cuenta/negocios`, ve el negocio como “En revisión” y puede
   entrar a `/admin/:id/...` para seguir editando todos los datos.
7. Cuando el super admin publica, el negocio aparece en directorio, mapa y storefront.
8. Si ya tiene un negocio y no tiene otra solicitud pendiente, puede crear otro con el
   mismo flujo.

### Super admin

1. `/super/negocios` agrega el filtro `Solicitudes (N)`.
2. Cada solicitud muestra negocio, slug, solicitante y fecha.
3. `Publicar` pone `active = true`, limpia `publication_requested_at`, guarda
   `published_at` y avisa al admin por correo.
4. `Despublicar` mantiene el negocio oculto y limpia la solicitud.

## 4. Backend

### Migración `backend/db/migrations/business-self-service.sql`

- `businesses.created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL`
- `businesses.publication_requested_at TIMESTAMP`
- `businesses.published_at TIMESTAMP`
- Índice único parcial:
  `(created_by) WHERE created_by IS NOT NULL AND active = false AND publication_requested_at IS NOT NULL`
- Backfill de `published_at` para negocios activos existentes.
- Registrar en `backend/db/setup.js`.

### Repositorio

`businessRepository.js`:

- Agregar `created_by`, `publication_requested_at`, `published_at` a `BUSINESS_FIELDS`.
- `findAll`: incluir datos del creador y `publication_pending`.
- `listForUser`: incluir `active`, `publication_requested_at`, `published_at`, `created_by`.
- Nuevos helpers para solicitud pendiente y publicación.

### Endpoints

- `POST /api/businesses`: alta de autoservicio (auth + no suspendido).
- `GET /api/admin/businesses?mine=1`: lista solo membresías, incluyendo inactivos.
- `POST /api/admin/businesses/:id/publication-request`: re-solicitar activación.
- `DELETE /api/admin/businesses/:id`: cancelar solicitud propia.
- `PUT /api/_super/businesses/:id`: publicar/despublicar y limpiar la solicitud.
- `GET /api/_super/businesses`: devolver `publication_pending` y datos del solicitante.

### Roles

`authService.getUserRoles` incluye los negocios inactivos de los que el usuario es
miembro (no super admin), para que pueda entrar a su panel y el drawer muestre el
acceso.

### Notificaciones

- `notificationService.notifyBusinessRequest` y `notifyBusinessPublished`.
- `superAlerts.notifyBusinessRequest`.
- `helpers/appLinks.js`: `superBusinessRequestsLink`.
- Evento SSE `business_request` manejado por `useOrderEvents`.

## 5. Frontend

- `pages/account/NewBusinessPage.jsx`: formulario completo reutilizando
  `AddressSearch`, `AddressFields`, `MapSection`, `HoursEditor`, `Toggle` y
  `BUSINESS_CATEGORIES`.
- `pages/account/MyBusinessesPage.jsx`: consulta `mine=1`, estados
  `Publicado`/`En revisión`/`Borrador`, CTA `Crear negocio` y `Cancelar solicitud`.
- `App.jsx` + `ClientLayout.jsx`: ruta `/cuenta/negocios/nuevo`.
- `AppDrawer.jsx`: `Mis negocios (N)` visible para todo usuario logueado.
- `AccountPage.jsx`: acceso directo a `Mis negocios`.
- `pages/admin/AdminLayout.jsx`: banner de estado y botón `Solicitar activación`.
- `pages/admin/StorePage.jsx`: copy según borrador, en revisión o despublicado.
- `pages/super/BusinessesPage.jsx`: tabs `Todos`/`Solicitudes`, publicación y SSE.
- `services/businessService.js`, `services/adminService.js` y `utils/slug.js`.

## 6. Pruebas

`backend/tests/integration/business-self-service.test.js`:

- Alta inactiva + membresía admin.
- Visibilidad en `/me` y `GET /admin/businesses?mine=1`.
- Storefront público 404 antes de publicar y 200 después.
- Segunda solicitud pendiente → 409.
- Validación de mínimos.
- Cancelación y nueva solicitud.
- Super admin ve `publication_pending` y publica.
- Usuario ajeno no puede cancelar.

## 7. Criterios de aceptación

- Cualquier cuenta logueada accede a `Mis negocios` y crea un negocio.
- El formulario permite todos los campos y exige los mínimos.
- El negocio nace inactivo, el creador es admin y el super admin recibe la solicitud.
- Solo hay una solicitud pendiente por cuenta.
- El super admin publica y el negocio se vuelve público.
- El admin puede editar, completar, subir imágenes y cancelar su solicitud.
- `npm run lint` y las pruebas pasan.
