# Plan: reorganizar "Mi cuenta" para listas largas de negocios

> **Estado:** Implementado — commit `e359f4b` (repo `ecomdelivery`).

## 1. Contexto

En `AccountPage`, la sección "Tus roles" enumera `Admin de {nombre}` por cada negocio del usuario. Para un **super admin**, `getUserRoles` (`backend/src/services/authService.js:144-160`) devuelve **todos los negocios activos** con `role: "super"`, así que la lista crece sin límite (10+ comercios). Además el label "Admin de X" es incorrecto para super admin.

## 2. Objetivo

Que "Mi cuenta" no crezca con el número de negocios:

- Resumen compacto de roles (chips) en lugar de la lista enumerada.
- Página dedicada `/cuenta/negocios` con buscador para admins de negocio.
- Super admin mantiene su acceso a `/admin`.

## 3. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Vista | D — resumen compacto + página `/cuenta/negocios` |
| D2 | Super admin | La card/ítem de negocios sigue apuntando a `/admin` |
| D3 | `/super/negocios` | Sin buscador por ahora |
| D4 | Datos | Sin cambios en backend/`/me`; se reutiliza `businessRoles` |
| D5 | Drawer | Sin cambios de comportamiento (ítem de negocios → `/admin`) |

## 4. Cambios

- **`AccountPage.jsx`**: reemplazar la lista enumerada de roles por chips (`Cliente`, `Super admin`, `N negocios`, `Repartidor`). La card de negocios apunta a `/cuenta/negocios` (admin de negocio) o `/admin` (super admin).
- **`pages/account/MyBusinessesPage.jsx`** (nueva): buscador local por nombre/slug y lista de `businessRoles` con link a `/admin/{id}/productos`.
- **`App.jsx`**: ruta `/cuenta/negocios` bajo `ClientLayout` + `PrivateRoute`.
- **`ClientLayout.jsx`**: metadata de header (`backTo: "/cuenta"`, título "Mis negocios").

## 5. Criterios de aceptación

- [x] "Mi cuenta" no enumera negocios; los muestra como chips con conteo.
- [x] Admin de negocio entra a `/cuenta/negocios` y puede buscar.
- [x] Super admin sigue entrando a `/admin` desde su card.
- [x] `npm run lint` (0 warnings) y `npm run build` pasan.
