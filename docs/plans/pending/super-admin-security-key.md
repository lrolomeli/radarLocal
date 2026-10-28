# Plan: clave de seguridad del super admin + TOTP en login

> **Estado:** Implementado — pendiente commit.

## 1. Contexto

Tener el rol `is_super_admin` era suficiente para ejecutar cualquier acción del panel `/super`. Se quiere una segunda barrera independiente del rol: una clave compartida definida en `.env`, pedida al entrar al panel y exigida por el backend en cada mutación. Además, el TOTP deja de usarse como confirmación por operación y pasa a ser segundo factor del login de super admins.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Variable | `SUPER_ADMIN_SECURITY_KEY` en `.env`, requerida al arrancar |
| D2 | Transporte | Header `X-Super-Key`, comparación timing-safe |
| D3 | Alcance backend | Todas las mutaciones de `/api/_super`; `GET/HEAD/OPTIONS` libres |
| D4 | Puerta del panel | Se pide una vez al entrar a `/super`; se guarda en `localStorage` hasta cerrar sesión |
| D5 | TOTP | Segundo factor del login normal, solo para super admins con TOTP configurado |
| D6 | Acciones de usuarios | Dejan de pedir TOTP; usan la clave del panel |
| D7 | Recuperación | `make-super-admin --reset-totp` para limpiar el TOTP de un super admin |

## 3. Cambios

- **Backend**
  - `middleware/auth.js`: `requireSuperKey` y `requireSuperKeyForMutations`.
  - `routes/super/index.js`: auth centralizada, `POST /security/verify` y middleware de mutaciones.
  - `routes/super/*.js`: quitar auth duplicada y campos `totp`.
  - `services/authService.js` + `routes/auth.js`: login en dos pasos con ticket JWT (`scope: totp_login`) y `POST /auth/login/totp`.
  - `services/superUserService.js`: quitar `requireTotp` de las acciones; conservar setup/estado/disable.
  - `scripts/make-super-admin.js`: flag `--reset-totp`.
  - `src/boot/worker.js`: `SUPER_ADMIN_SECURITY_KEY` en `REQUIRED_ENV`.
- **Frontend**
  - `services/superKeyStore.js`: persistencia de la clave.
  - `services/apiClient.js`: header automático y limpieza en 403 de clave.
  - `components/super/SuperKeyGate.jsx`: puerta de `/super`.
  - `pages/LoginPage.jsx`: paso de código TOTP.
  - `pages/super/UsersPage.jsx`, `components/super/UserActionsModal.jsx`, `services/superUserService.js`: quitar TOTP por acción.
  - `pages/super/TotpPage.jsx`: textos ajustados al login.
- **Tests**
  - `helpers/env.js` y `helpers/api.js`: clave de prueba y header automático.
  - Ajustar `super-users.test.js` y `driver-request.test.js`.
  - Nuevos tests de clave y de login TOTP.
- **Docs/Infra**
  - `.env.example`, `docker-compose.yml`, `README.md`, `docs/commands.md`, `docs/rules/backend-rules.md`, `docs/file-inventory.md` y este plan.

## 4. Criterios de aceptación

- [x] Sin `SUPER_ADMIN_SECURITY_KEY` el backend no arranca.
- [x] Una mutación de `/api/_super` sin clave válida responde 403.
- [x] Los `GET` de `/api/_super` funcionan con solo el JWT de super admin.
- [x] La clave se pide una vez al entrar a `/super`, se recuerda en el dispositivo y se borra al cerrar sesión.
- [x] Un super admin con TOTP configurado requiere el código al iniciar sesión.
- [x] Las acciones de usuarios ya no piden TOTP.
- [x] Lint y tests pasan en backend y frontend.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 34 suites, 266 tests ✅
  - Frontend lint ✅ y build ✅
  - Health checks: 4/4 ✅
- Pendiente: prueba manual del flujo de clave + TOTP en navegador.
