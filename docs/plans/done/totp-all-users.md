# Plan: TOTP opcional para todas las cuentas

> **Estado:** Implementado — commit `65c81a7`.

## 1. Contexto

El TOTP estaba limitado al super admin: el login solo lo exigía para `is_super_admin`, los endpoints vivían en `/_super/totp/*` y la única UI era `/super/seguridad`. Se abre como segundo factor opcional para cualquier cuenta desde `/cuenta/seguridad`, sin pedir contraseña: solo la sesión iniciada. Activar requiere confirmar el código del autenticador y desactivar requiere el código actual.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Opcional para cualquier usuario |
| D2 | UI | `/cuenta/seguridad` + enlace en `Mi cuenta` |
| D3 | Login | Cualquier usuario con TOTP activo pasa por el segundo paso |
| D4 | Verificación | Solo sesión iniciada; sin contraseña |
| D5 | Activar | Sesión + código de confirmación del autenticador |
| D6 | Desactivar | Sesión + código TOTP actual |
| D7 | Recuperación | Reset por super admin en `/super/usuarios` + CLI |
| D8 | Super admin | Mismo flujo; su TOTP solo se recupera por CLI |

## 3. Cambios

- **Backend**
  - Nuevo `services/accountSecurityService.js` con status/setup/confirm/disable/reset.
  - `routes/profile.js`: `GET/POST /profile/security/totp/*` con `authenticate` y `authLimiter`.
  - `services/authService.js`: TOTP en login para cualquier usuario; `totp_enabled` en login y `getMe`.
  - `routes/super/users.js`: quitar `/_super/totp/*`; agregar `POST /users/:uid/reset-totp`.
  - `services/superUserService.js`: quitar lógica TOTP y `requireTotp`; agregar `resetUserTotp`.
- **Frontend**
  - Nuevo `services/securityService.js`.
  - Extraer `components/security/TotpSettings.jsx` con variante `user`/`super`.
  - Nuevo `components/security/TotpDisableModal.jsx` (solo código).
  - Nueva `pages/account/SecurityPage.jsx` y ruta `/cuenta/seguridad`.
  - `AccountPage.jsx`: enlace “Seguridad” con estado.
  - `UserActionsModal.jsx` + `UsersPage.jsx`: botón y confirmación para resetear TOTP.
- **Tests**
  - Nuevo `user-totp.test.js` (setup, login, disable, permisos).
  - Reset por super admin y actualización de `super-login-totp.test.js`.
- **Docs**
  - Este plan, `docs/rules/backend-rules.md`, `docs/commands.md`, `README.md`, `docs/file-inventory.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Cualquier usuario activa TOTP desde `/cuenta/seguridad` solo con sesión.
- [x] Activar exige confirmar el código del autenticador.
- [x] Con TOTP activo, el login pide el código después de la contraseña.
- [x] Desactivar exige el código TOTP actual, sin contraseña.
- [x] Un super admin puede resetear el TOTP de usuarios no super admin.
- [x] `./scripts/run-all-tests.sh unit` pasa completo.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 35 suites, 274 tests ✅
  - Frontend lint ✅ y build ✅
  - Health checks: 4/4 ✅
- Pendiente: prueba manual del flujo de activación, login y desactivación.
