# Plan: eliminar usuarios desde el panel super admin

> **Estado:** Implementado — commit `af8a429` (repo `ecomdelivery`).

## 1. Contexto

El panel `/super/usuarios` permite asignar negocios, convertir en repartidor y ajustar
reputación, pero no eliminar cuentas registradas. Se necesita que el super admin pueda
borrar usuarios definitivamente, con las mismas garantías de seguridad que las demás
acciones sensibles (TOTP).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Tipo de borrado | Definitivo total: se elimina la cuenta y sus datos dependientes. |
| D2 | Pedidos | Se eliminan los pedidos donde el usuario participó como cliente **o** como repartidor. |
| D3 | Auditoría de fraude | Los `fraud_reports` asociados se eliminan en cascada con sus pedidos. |
| D4 | Seguridad | Exige TOTP válido, igual que las demás acciones sensibles. |
| D5 | Super admins | No se puede eliminar a otro super admin ni a la propia cuenta. |
| D6 | Teléfono/email | Al borrar la fila quedan liberados para un futuro registro. |
| D7 | Transacción | Todo el borrado corre en una sola transacción. |

> **Alcance destructivo:** borrar un repartidor también elimina los pedidos que entregó,
> afectando el historial y las ventas de los negocios. Es irreversible.

## 3. Backend

- `src/services/superUserService.js`
  - `deleteUser(db, actorUid, uid, { totp })`:
    - `requireTotp(db, actorUid, totp)`.
    - `uid === actorUid` → `ForbiddenError` `cannot_delete_self`.
    - Busca el objetivo con `FOR UPDATE`; inexistente → `NotFoundError`.
    - `is_super_admin` → `ForbiddenError` `cannot_delete_super_admin`.
    - `DELETE FROM orders WHERE user_id = $1 OR driver_id = $1`.
    - `DELETE FROM users WHERE uid = $1` (cascada a direcciones, repartidor, membresías,
      cupones, verificaciones y tokens).
- `routes/super/users.js`
  - `POST /users/:uid/delete` con `{ totp }`, dentro de `authenticate + requireSuperAdmin`.
  - Ejecuta el servicio dentro de `req.tx`.
- Sin migración: tras borrar los pedidos, las FKs existentes cubren el resto de dependencias.

## 4. Frontend

- `services/superUserService.js`: `remove(uid, { totp })`.
- `pages/super/UsersPage.jsx`:
  - Botón **Eliminar** solo para usuarios que no son super admin.
  - `ConfirmDialog` destructivo con advertencia de alcance.
  - Luego `TotpPromptModal` reutilizando el flujo `run(...)`.
  - Toast “Usuario eliminado” e invalidación de `["super","users"]`.

## 5. Tests

`tests/integration/super-users.test.js`:

- Borra un usuario normal y sus dependencias.
- Borra pedidos como cliente y como repartidor, `order_products` y `fraud_reports`.
- Exige TOTP válido (sin TOTP/código inválido → 403).
- Bloquea auto-eliminación y eliminación de otros super admins.
- Rechaza usuarios no super admin (403) e inexistentes (404).

## 6. Criterios de aceptación

- [x] El botón **Eliminar** no aparece para super admins.
- [x] La eliminación pide confirmación destructiva y TOTP.
- [x] El usuario desaparece del listado y no puede iniciar sesión.
- [x] Se borran sus pedidos como cliente/repartidor y datos dependientes.
- [x] Super admins y la propia cuenta quedan protegidos.
- [x] Lint frontend limpio y tests de integración pasan; backend conserva un warning preexistente en `orderService.js` (`max-lines`).
