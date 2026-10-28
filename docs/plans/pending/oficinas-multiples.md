# Plan: oficinas de Aytencargo en una vista independiente

> **Estado:** Implementado — pendiente commit.

## 1. Contexto

La oficina de Aytencargo era un registro único en `settings`. Se mueve a una entidad `offices` con CRUD propio en `/super/oficinas` (nombre, dirección, mapa, teléfono, horario y activa). El repartidor ve la oficina más cercana a su zona base y puede abrir las demás. La vista de Ajustes conserva su grid global sin la tarjeta de oficina.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Nueva vista | `/super/oficinas` |
| D2 | Navegación | Sidebar/grupo Sistema + tab móvil + acceso rápido en dashboard |
| D3 | Datos | Nombre, dirección, lat/lng, teléfono, horario, activa |
| D4 | Horario | Texto libre |
| D5 | Repartidor | Oficina más cercana a su base + lista de las demás |
| D6 | Oficina existente | Se migra como “Oficina principal” |
| D7 | Borrado | Activar/desactivar y eliminar con confirmación |
| D8 | Ajustes | Solo se quita la tarjeta de oficina; el grid no cambia |

## 3. Cambios

- **Backend**
  - Migración `offices.sql` + registro en `db/setup.js`; seed desde `settings.office_*` y limpieza de esas claves.
  - `repositories/officeRepository.js` y `routes/super/offices.js` (GET/POST/PUT/DELETE).
  - `driverService.getProfile` devuelve `offices` activas.
  - Quitar `getOfficeConfig` y los campos `office_*` de settings.
  - Tests de CRUD, permisos y perfil del repartidor.
- **Frontend**
  - `pages/super/OfficesPage.jsx`, `services/superOfficeService.js`.
  - Formulario con `MapSection`, listado/grid, activa y eliminar.
  - Sidebar, tabs móviles, dashboard y ruta.
  - Quitar oficina de `SettingsPage`.
  - `components/driver/OfficeInfo.jsx` con cálculo por base del repartidor.
  - Actualizar `ReturnsPage`, `FraudReportModal` y `ActivePage`.
- **Docs**
  - Este plan, `docs/rules/backend-rules.md`, `docs/rules/design-rules.md`, `docs/commands.md`, `README.md`, `docs/file-inventory.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Ajustes conserva su grid global sin oficina.
- [x] `/super/oficinas` permite crear, editar, activar/desactivar y eliminar.
- [x] La oficina existente se migra automáticamente.
- [x] El repartidor ve la más cercana a su base y puede consultar las demás.
- [x] Oficinas inactivas no aparecen al repartidor.
- [x] Las mutaciones exigen `X-Super-Key`.
- [x] Lint, tests y build pasan.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 38 suites, 289 tests ✅
  - Frontend lint ✅ y build ✅
  - Health checks: 4/4 ✅
- Migración `offices` aplicada en la base de desarrollo; sin oficinas legacy configuradas para sembrar.
- Pendiente: prueba manual creando una oficina y verificando la vista del repartidor.
