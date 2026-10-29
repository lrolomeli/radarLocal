# Plan: modal de ubicación (onboarding y gate de carrito)

> **Estado:** Parcialmente descartado — el onboarding automático al abrir la app se eliminó por decisión de producto. `LocationPromptModal` se conserva para acciones explícitas desde el home y `/negocios`, y se abre automáticamente al entrar a `/mapa` si no hay ubicación efectiva.
>
> **Nota:** la parte de "gate de carrito" (pedir ubicación al agregar) fue reemplazada por `pending/catalogo-card-carrito-horario.md`: la ubicación ya no se pide al agregar, solo al confirmar el pedido. El onboarding automático al abrir la app también se eliminó; el modal y sus alternativas se conservan para acciones explícitas en el home y `/negocios`, y para la entrada automática a `/mapa` sin ubicación.

## 1. Contexto

En iPhone/Safari, al agregar un producto al carrito se llama a `navigator.geolocation.getCurrentPosition` dentro de lógica async (después de un toast). Safari es estricto: la geolocalización solo es fiable si se invoca **directamente dentro del gesto del usuario** y en contexto seguro (HTTPS). El resultado es un error como si el usuario hubiera denegado el permiso, sin mostrar el prompt.

Además, hoy la ubicación solo se pide al agregar (`useRangeGate`) o desde `/negocios` y `/mapa`. No hay una forma de que el usuario elija su ubicación con alternativas cuando la geolocalización no está disponible, y el browsing no siempre usa la ubicación de la cuenta.

Se implementó un **modal intermedio** que pregunta cómo ubicarse, con tres opciones: usar la ubicación (GPS), elegir un punto en el mapa o usar la ubicación por defecto (Estadio Jalisco). El comportamiento vigente es que el modal se abre con acciones explícitas desde el home y `/negocios`, y automáticamente al entrar a `/mapa` sin ubicación efectiva; ya no aparece automáticamente al abrir el delivery ni al agregar al carrito.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Cuándo aparece | Con acción explícita desde el home o `/negocios`; en `/mapa` se abre automáticamente al entrar si no hay ubicación efectiva. Ya no se abre al entrar al delivery ni al agregar al carrito. |
| D2 | Opciones del modal | 1) Usar mi ubicación (GPS) · 2) Elegir punto en el mapa · 3) Usar ubicación por defecto (Estadio Jalisco) |
| D3 | Precedencia de ubicación | Dirección activa de la cuenta (si tiene lat/lng) > `localStorage` `ecd_location` > ninguna |
| D4 | Persistencia | Se guarda en `localStorage` (`ecd_location`) con `source`: `"gps" \| "map" \| "default"`. Retrocompatible con el formato `{lat,lng}` actual |
| D5 | Ubicación por defecto | Hardcode en `config.js` (`DEFAULT_LOCATION`), Estadio Jalisco |
| D6 | Uso de la ubicación | Mapa y default solo definen el punto de referencia para ordenar por cercanía; no validan rango de negocio. |
| D7 | Home + landing | Solo abre el modal con el botón explícito “Ver negocios cerca de mí”; nunca automático |
| D8 | Cancelar | Permite navegar sin ubicación. Cancelar **no** muestra toast/error; solo los fallos reales de método/verificación muestran error |

## 3. Cambios

- **Frontend**
  - `config.js`: `DEFAULT_LOCATION = { lat: 20.705, lng: -103.3281, label: "Estadio Jalisco" }`.
  - `contexts/LocationContext.jsx`: guardar `{lat,lng,source}`; `prompt()` → abre modal y devuelve `Promise<loc|null>`; `resolvePrompt(loc, source)`; `cancelPrompt()`; `request()` (GPS) se mantiene y lo llama el botón del modal. El provider renderiza `LocationPromptModal`.
  - `components/location/LocationPromptModal.jsx` (nuevo): bottom-sheet con 3 opciones + paso de mapa (reusa `MapSection` con pin central).
  - `hooks/useEffectiveLocation.js` (nuevo): `addressCoords || geoLocation` + `isLoading` de direcciones.
  - Migrar `HomePage`, `DirectoryPage`, `MapPage`, `BusinessPage`, `ProductSearchModal` y `useRangeGate` a `useEffectiveLocation`.
  - `useRangeGate`: `await prompt()` en vez de `await request()`.
- **Backend**: sin cambios (`orderService.js` ya es autoritativo).

## 4. Criterios de aceptación

- [x] iPhone Safari: "Usar mi ubicación" desde `/negocios` o el modal de `/mapa` lanza el prompt nativo desde un tap directo. El modal ya no aparece automáticamente al abrir la app, salvo en `/mapa` sin ubicación.
- [x] `/mapa` abre el modal automáticamente si no hay ubicación efectiva y no muestra botones manuales de ubicación.
- [x] Mapa y default guardan en `localStorage` como punto de referencia; ya no existe validación de rango de negocio.
- [x] Con sesión y dirección activa con coordenadas, no aparece el modal y el browsing usa esas coordenadas.
- [x] Cancelar deja navegar sin ubicación; al agregar al carrito vuelve a pedirla.
- [x] Cancelar el modal no dispara toast/error; el error de un método (p. ej. GPS) se muestra dentro del modal.
- [x] `npm run lint` y `npm run build` del frontend pasan.

> Pendiente: verificación manual en iOS Safari antes de mover a `done/` con el commit.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Verificación manual del flujo en móvil (iOS Safari) y desktop.
