# Plan: asignar repartidor sin zona base

> **Estado:** Implementado — commit `099283a` (repo `ecomdelivery`).

## 1. Contexto

Para asignar el rol de repartidor, el super admin debía registrar una zona base (modal con lat/lng o geolocalización). La ubicación no es necesaria para asignar el rol: el repartidor puede actualizar su ubicación desde su panel ("Mi zona"), y `PUT /driver/availability` ya lo permite.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alta de repartidor | Sin coordenadas; solo promoción con TOTP |
| D2 | Super admin | Se elimina la acción "Cambiar zona" y el modal `DriverZoneModal` |
| D3 | Ubicación del repartidor | Se actualiza desde "Mi zona" (`ZonePage`) en su panel |
| D4 | Backend | `makeDriver` permite crear sin base (base null) |

## 3. Cambios

- `backend/src/services/superUserService.js`: quitar el `base_required` al crear; el `upsert` soporta base null.
- `frontend/src/pages/super/UsersPage.jsx`: "Hacer repartidor" directo (sin modal); se quita "Cambiar zona".
- Se elimina `frontend/src/components/super/DriverZoneModal.jsx`.
- Test `backend/tests/integration/super-users.test.js`.

## 4. Criterios de aceptación

- [x] El super admin asigna repartidor sin capturar ubicación.
- [x] El repartidor actualiza su ubicación desde "Mi zona".
- [x] No queda código muerto (`DriverZoneModal` eliminado).
- [x] `npm run lint`, `npm run build` y la batería (con el test nuevo) pasan.
