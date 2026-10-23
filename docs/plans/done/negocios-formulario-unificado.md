# Plan: unificar el alta de negocios

> **Estado:** Implementado — commit `9390633`.
>
> **Actualizado:** el formulario compartido evolucionó a un alta de dos pasos que
> solo recaba nombre, slug, categoría, domicilio y ubicación con pin. Ver
> `docs/plans/pending/negocios-alta-dos-pasos.md`.

## 1. Contexto

Existen dos altas de negocio con lógica duplicada:

- `POST /api/_super/businesses`: formulario mínimo (nombre, slug, descripción,
  categoría y tiempo de entrega), crea el negocio activo y sin membresía.
- `POST /api/businesses`: formulario completo (datos, marca, ubicación, horario y
  envíos), crea el negocio inactivo, asigna al creador como `admin` y notifica al
  super admin.

Ambos flujos validan y mapean campos por separado. Se busca una sola
implementación del formulario y de la creación, manteniendo únicamente las
diferencias de política.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Formulario | Uno solo, completo e idéntico para super admin y usuario |
| D2 | Estado inicial | Super admin: publicado de inmediato. Usuario: inactivo y pendiente |
| D3 | Membresía | Super admin: sin membresía. Usuario: `admin` en `business_members` |
| D4 | Validación | Compartida. Mínimos: nombre y slug. Categoría y ubicación opcionales |
| D5 | Imágenes | Logo y banner opcionales; se suben después del alta en ambos flujos |
| D6 | Endpoints | Se mantienen separados por permisos y política |
| D7 | Redirección | Super admin a `/super/negocios`; usuario a `/cuenta/negocios` |

## 3. Backend

### `backend/helpers/business.js`

- `validateNewBusiness(body)`: nombre requerido (≤150), slug con regex y lista de
  reservados, descripción ≤1000 y `validateBusinessPayload`. Sin exigir categoría
  ni ubicación.
- `buildBusinessCreateData(body, overrides)`: mapea y normaliza slug, nombre,
  descripción, categoría, dirección, horario, timezone, radio y tiempo de entrega.

### `backend/routes/super/businesses.js`

- Reemplazar `createRules` y el mapeo duplicado por los helpers compartidos.
- Mantener `active = true`, sin membresía y sin notificaciones.

### `backend/routes/businesses.js`

- Eliminar `validLocation` y `validateSelfService`.
- Usar los helpers compartidos y mantener la transacción, `addMember`, el límite
  de una solicitud pendiente, el manejo de `23505` y las notificaciones.

## 4. Frontend

### `frontend/src/shared/BusinessCreateForm.jsx`

- Extraer el formulario completo de `NewBusinessPage.jsx`.
- Secciones: Datos del negocio, Marca, Ubicación, Horario y Envíos.
- Maneja estado, búsqueda de CP, geolocalización, mapa, horarios e imágenes.
- Valida nombre y slug; categoría y ubicación opcionales.
- Props: `submitLabel`, `savingLabel`, `onSubmit(payload, files)`.

### Páginas

- `frontend/src/pages/account/NewBusinessPage.jsx`: wrapper con el aviso de
  solicitud pendiente; crea con `createMine` y navega a `/cuenta/negocios`.
- `frontend/src/pages/super/BusinessForm.jsx`: wrapper con botón Volver; crea con
  `create` y navega a `/super/negocios`.

### Imágenes

- `businessService.uploadBusinessImages(businessId, { logo, banner })` usando los
  endpoints admin de marca, válidos para super admin y admin del negocio.

## 5. Pruebas

- Autoservicio: categoría y ubicación opcionales; nombre/slug obligatorios.
- Super admin: alta con payload completo, `active = true` y sin membresía.
- Mantener en verde solicitud pendiente, publicación, cancelación y visibilidad.

## 6. Criterios de aceptación

- Ambos formularios muestran las mismas secciones y campos.
- El super admin crea publicado, sin membresía y con imágenes opcionales.
- El usuario crea inactivo, queda como admin, aparece en “Mis negocios” y notifica
  al super admin.
- Categoría y ubicación son opcionales en ambos flujos.
- `npm run lint` y las pruebas de integración pasan.
