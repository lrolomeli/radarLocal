# Plan: código por email como segundo factor opcional

> **Estado:** Implementado — commit `65c81a7`.

## 1. Contexto

El login ya soporta un segundo paso para TOTP. Se agrega un segundo método: código de 6 dígitos enviado al correo, disponible solo si `email_verified = true`. El usuario puede activar TOTP, email OTP o ambos y elegir al iniciar sesión. Todos los factores comienzan apagados; una migración única limpia los factores de las cuentas existentes para que nadie quede obligado a usar código.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D0 | Estado inicial | TOTP y email OTP apagados para todas las cuentas |
| D1 | Cuentas existentes | Migración única que limpia TOTP/email OTP |
| D2 | Factores | TOTP y email pueden activarse manualmente |
| D3 | Login | Sin código hasta que el usuario active un factor |
| D4 | Elección | Si activa ambos, elige método al iniciar sesión |
| D5 | Requisito email | `email_verified = true` para activar/usar email OTP |
| D6 | Código | 6 dígitos, 10 min, 5 intentos, un código por propósito |
| D7 | Desactivar email | Código enviado al correo; sin contraseña |
| D8 | Reset admin | Limpia TOTP y email OTP juntos |

## 3. Cambios

- **Backend**
  - Migraciones `email-otp.sql` y `reset-second-factors.sql` + registro en `db/setup.js`.
  - Nuevo `services/emailOtpService.js` (crear/verificar/enviar/limpiar códigos).
  - `helpers/notifications.js`: correo con código, `dev_code` solo fuera de producción.
  - `services/accountSecurityService.js`: estado combinado, activar/desactivar email OTP y reset de ambos factores.
  - `services/authService.js`: login multi-factor (`two_factor_required`, `methods`) y validación por método.
  - `routes/auth.js`: `/auth/login/email-code` y `/auth/login/verify`; alias `/auth/login/totp`.
  - `routes/profile.js`: `/profile/security/status` y `/profile/security/email/*`.
  - `routes/super/users.js`: `/reset-second-factor` con alias `/reset-totp`.
- **Frontend**
  - `services/securityService.js`: estado combinado y email OTP.
  - `SecuritySettings`: cards TOTP y email, aviso/reenvío si el correo no está verificado.
  - `LoginPage`: elección de método, envío de código por email y reenvío con cooldown.
  - `AccountPage`: “2FA activo” si cualquier factor está activo.
  - `UserActionsModal`/`UsersPage`: “Restablecer segundo factor”.
- **Tests**
  - Nuevo `email-otp.test.js` (activación, login, expiración, intentos, reset).
  - Actualizar tests de TOTP al payload `two_factor_required`.
- **Docs**
  - Este plan, `docs/rules/backend-rules.md`, `docs/commands.md`, `README.md`, `docs/file-inventory.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Tras la migración, todas las cuentas entran solo con contraseña.
- [x] Ningún factor se activa automáticamente.
- [x] El usuario puede activar TOTP, email OTP o ambos.
- [x] Email OTP exige correo verificado.
- [x] Si activa ambos, elige método al iniciar sesión.
- [x] Desactivar email exige código enviado al correo.
- [x] Reset de super admin limpia ambos factores.
- [x] `./scripts/run-all-tests.sh unit` pasa completo.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 36 suites, 283 tests ✅
  - Frontend lint ✅ y build ✅
  - Health checks: 4/4 ✅
- Cuenta super admin verificada en DB: `totp_enabled=false` y `email_otp_enabled=false`.
- Pendiente: prueba manual del flujo de elección de método y recepción del correo real.
