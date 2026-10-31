# Plan: cambio de contraseña desde Mi cuenta

> **Estado:** Implementado — commit `b8aebef`.

## 1. Contexto

La cuenta se crea con teléfono/correo y contraseña, pero no existe forma de cambiarla desde la app. Hoy `/cuenta/seguridad` solo administra el segundo factor (TOTP y código por email). Se agrega un cambio de contraseña self-service: el usuario escribe su contraseña actual y la nueva, sin cerrar sesión ni pasar por correo.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Autorización | Solo la sesión del propio usuario (`authenticate`) |
| D2 | Verificación | Se exige la contraseña actual con `bcrypt.compare` |
| D3 | Política | Mínimo 6 y máximo 128 caracteres, igual que el registro |
| D4 | Nueva igual a la actual | Se rechaza con `password_unchanged` |
| D5 | Contraseña incorrecta | `400` con código `invalid_current_password` (no cierra la sesión) |
| D6 | Sesiones existentes | No se invalidan: el JWT es stateless y sigue vigente hasta expirar |
| D7 | Rate limit | `authLimiter` (15 intentos / 15 min) |
| D8 | UI | Modal compartido (`ChangePasswordModal`) abierto desde una fila en `/cuenta` y un card en `/cuenta/seguridad` |
| D9 | Formulario | Contraseña actual, nueva y confirmación; toggle de visibilidad con `PasswordField` |

## 3. Cambios

- **Backend**
  - `src/services/accountSecurityService.js`: `changePassword` (validación, verificación bcrypt, hash y `userRepo.updatePassword`).
  - `routes/profile.js`: `POST /profile/security/password` con `authenticate` + `authLimiter`.
- **Frontend**
  - `services/securityService.js`: `changePassword(currentPassword, newPassword)`.
  - `components/security/ChangePasswordModal.jsx`: modal con los tres campos y validación local.
  - `components/security/SecuritySettings.jsx`: card "Contraseña" con botón "Cambiar".
  - `pages/AccountPage.jsx`: fila "Cambiar contraseña" que abre el mismo modal.
- **Tests**
  - Nuevo `backend/tests/integration/user-password.test.js` (sesión, contraseña actual incorrecta, política, sin cambios y login con la nueva).
- **Docs**
  - Este plan, `docs/rules/backend-rules.md`, `docs/file-inventory.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Sin sesión, el endpoint responde `401`.
- [x] Con contraseña actual incorrecta responde `400` y no cambia nada.
- [x] La nueva contraseña exige mínimo 6 caracteres y debe ser distinta a la actual.
- [x] Tras el cambio, el login con la contraseña anterior falla y con la nueva funciona.
- [x] El modal se abre desde `/cuenta` y desde `/cuenta/seguridad`, y se cierra al guardar.
- [x] `./scripts/run-all-tests.sh unit` pasa completo.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 52 suites, 379 tests ✅
  - Frontend lint ✅, tests 13/13 ✅ y build ✅
  - Health checks: 4/4 ✅
- Pendiente: prueba manual del modal y del mensaje “Contraseña actualizada”.
