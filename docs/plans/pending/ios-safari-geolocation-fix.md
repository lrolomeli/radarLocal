# Plan: diagnóstico y fix de geolocalización en Safari iPhone

> **Estado:** En implementación — Fase 1 (diagnóstico) y Fase 2 (ayuda de permisos) implementadas; falta verificación manual en dispositivo.

## 1. Contexto

En producción (`delivery.aytencargo.com`, HTTPS) la opción **"Usar mi ubicación"** del modal de ubicación (`LocationPromptModal`) falla en Safari iPhone: muestra "No pudimos obtener tu ubicación. Elige un punto en el mapa o usa la ubicación por defecto."

El error viene del callback de error de `navigator.geolocation.getCurrentPosition` en `LocationContext.request()`. Hoy **todos** los fallos se colapsan en `status: "denied"` y un mensaje genérico, así que no se puede distinguir la causa:

| `code` | Significado | Causa típica en iOS Safari |
|---|---|---|
| 1 | PERMISSION_DENIED | Gesto inválido, sitio sin permiso, contexto inseguro, ubicación del sistema off |
| 2 | POSITION_UNAVAILABLE | Throttling de Safari (~5 min tras llamadas repetidas) |
| 3 | TIMEOUT | `timeout: 10000` corto para un primer fix |

Además, `handleGps` es `async` y hace `await onUseGps()` (`LocationPromptModal.jsx:57`), patrón que Safari castiga si el gesto de usuario se pierde, y no se verifica `isSecureContext` ni `navigator.permissions`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Objetivo | Diagnosticar primero (código de error real) antes de tocar el flujo |
| D2 | Visibilidad sin consola | Mostrar el estado de permiso/error en el propio modal |
| D3 | Logs | Detallados solo con `?geoDebug=1` o en desarrollo; en prod quedan silenciosos |
| D4 | Alcance de Fase 1 | Solo instrumentación; no cambia el comportamiento del flujo |
| D5 | Fase 2 — causa raíz | Ubicación apagada a nivel sistema; la app no puede activarla, solo guiar |
| D6 | Fase 2 — presentación | Bloque de ayuda por plataforma (`ios`/`android`/`other`) en modal, `/mapa` y `/negocios` |

## 3. Cambios Fase 1 (diagnóstico)

- `frontend/src/contexts/LocationContext.jsx`
  - `lastErrorRef` con `{ code, message }` actualizado en los callbacks de error de `request()` y `getCurrentPosition()`.
  - `getLastError()` expuesto por el contexto.
  - `logGeoDiagnostics(scope, err)` (gated por `import.meta.env.DEV` o `?geoDebug=1`) que registra `code`, `message`, `isSecureContext`, `protocol`, `host`, `navigator.standalone` y `navigator.permissions.query({ name: "geolocation" })`.
- `frontend/src/components/location/LocationPromptModal.jsx`
  - Prop `onLastError`; `errorCode` guarda el `code` para decidir la ayuda posterior.

## 4. Criterios de aceptación Fase 1

- [x] Al fallar el GPS en iPhone, el modal conoce el `code` real.
- [x] Con `?geoDebug=1` aparecen en consola el código, el contexto seguro y el estado de permiso.
- [x] El flujo (elegir mapa/default/cancelar) no cambia de comportamiento.
- [ ] `npm run lint` y `npm run build` del frontend pasan.

## 5. Fase 2 (según el código observado)

**Causa raíz confirmada (Fase 1):** `code 1` en iPhone con Location Services apagado a nivel sistema. Un sitio de referencia de geolocalización también fallaba en el mismo dispositivo, por lo que el bloqueo es del dispositivo/navegador, no de la app. El fix es guiar al usuario a activar la ubicación.

- `frontend/src/utils/geoHelp.js` (nuevo): `detectGeoPlatform()` (`ios`/`android`/`other`) y `geoPermissionHelp()` con los pasos de Ajustes por plataforma.
- `frontend/src/components/location/GeoPermissionHelp.jsx` (nuevo): bloque de ayuda (título + pasos) con tokens `ate-*` y `aria-live`.
- `LocationPromptModal`: con `errorCode === 1` muestra el bloque de ayuda; con `code 2/3` conserva el mensaje genérico.
- `MapPage` y `DirectoryPage`: muestran la ayuda cuando `status === "denied"`.

Pendiente/descartable por ahora: pre-chequeo `navigator.permissions.query`, guarda de `isSecureContext` y refactor del gesto síncrono. Se retoman si aparece un caso distinto a la ubicación del sistema apagada.

### Criterios de aceptación Fase 2

- [ ] Con `code 1` en iPhone, el modal muestra los pasos de Ajustes de iOS.
- [ ] Con `code 1` en Android, muestra los pasos de Android/Chrome.
- [ ] En otro navegador, mensaje genérico.
- [ ] Con `code 2/3`, mensaje de reintento (no la ayuda de permisos).
- [ ] `/mapa` y `/negocios` muestran la ayuda cuando `status === "denied"`.
- [ ] Elegir mapa/default y cancelar siguen funcionando.
- [ ] `npm run lint` y `npm run build` pasan.

## 6. Verificación

- Manual en Safari iPhone (prod): reproducir `code 1` y confirmar la ayuda de Ajustes.
- `cd frontend && npm run lint && npm run build`.
