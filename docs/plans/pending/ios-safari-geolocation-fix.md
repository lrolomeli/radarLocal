# Plan: diagnóstico y fix de geolocalización en Safari iPhone

> **Estado:** En implementación — Fase 1 (diagnóstico) implementada; Fase 2 pendiente de confirmar el código de error.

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
| D2 | Visibilidad sin consola | Mostrar `(código N)` en el mensaje del modal para leerlo en el iPhone |
| D3 | Logs | Detallados solo con `?geoDebug=1` o en desarrollo; en prod quedan silenciosos |
| D4 | Alcance de Fase 1 | Solo instrumentación; no cambia el comportamiento del flujo |

## 3. Cambios Fase 1 (diagnóstico)

- `frontend/src/contexts/LocationContext.jsx`
  - `lastErrorRef` con `{ code, message }` actualizado en los callbacks de error de `request()` y `getCurrentPosition()`.
  - `getLastError()` expuesto por el contexto.
  - `logGeoDiagnostics(scope, err)` (gated por `import.meta.env.DEV` o `?geoDebug=1`) que registra `code`, `message`, `isSecureContext`, `protocol`, `host`, `navigator.standalone` y `navigator.permissions.query({ name: "geolocation" })`.
- `frontend/src/components/location/LocationPromptModal.jsx`
  - Prop `onLastError`; el mensaje de error incluye `(código N)` cuando está disponible.

## 4. Criterios de aceptación Fase 1

- [ ] Al fallar el GPS en iPhone, el modal muestra el `code` numérico real.
- [ ] Con `?geoDebug=1` aparecen en consola el código, el contexto seguro y el estado de permiso.
- [ ] El flujo (elegir mapa/default/cancelar) no cambia de comportamiento.
- [ ] `npm run lint` y `npm run build` del frontend pasan.

## 5. Fase 2 (pendiente, según el código observado)

- Diferenciar mensajes/acciones por `code`: 1 → instrucciones de Ajustes (Safari → Ubicación); 2 → reintento con espera (throttling); 3 → timeout mayor/reintento.
- Guarda de contexto inseguro (`!window.isSecureContext`).
- Garantizar llamada síncrona en el tap (refactor de `handleGps` a handler no-async).
- Alinear opciones GPS con los flujos que ya funcionan (`ZonePage.jsx:51`, `AddressWizard.jsx:102`).
- Pre-chequeo `navigator.permissions.query`.
- Quitar la instrumentación temporal.

## 6. Verificación

- Manual en Safari iPhone (prod) tras Fase 1: anotar el código mostrado.
- `cd frontend && npm run lint && npm run build`.
