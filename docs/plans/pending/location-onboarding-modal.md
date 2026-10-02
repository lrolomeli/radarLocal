# Plan: modal de ubicación (onboarding y gate de carrito)

> **Estado:** En implementación.
>
> **Nota:** la parte de "gate de carrito" (pedir ubicación al agregar) fue reemplazada por `pending/catalogo-card-carrito-horario.md`: la ubicación ya no se pide al agregar, solo al confirmar el pedido. El onboarding y las alternativas de ubicación se conservan.

## 1. Contexto

En iPhone/Safari, al agregar un producto al carrito se llama a `navigator.geolocation.getCurrentPosition` dentro de lógica async (después de un toast). Safari es estricto: la geolocalización solo es fiable si se invoca **directamente dentro del gesto del usuario** y en contexto seguro (HTTPS). El resultado es un error como si el usuario hubiera denegado el permiso, sin mostrar el prompt.

Además, hoy la ubicación solo se pide al agregar (`useRangeGate`) o desde `/negocios` y `/mapa`. No hay una forma de que el usuario elija su ubicación con alternativas cuando la geolocalización no está disponible, y el browsing no siempre usa la ubicación de la cuenta.

Se quiere un **modal intermedio** que pregunte al usuario cómo quiere ubicarse, con tres opciones: usar su ubicación (GPS), elegir un punto en el mapa, o usar una ubicación por defecto (Estadio Jalisco). El modal debe aparecer al abrir el delivery cuando no haya ubicación, y de nuevo al agregar al carrito si sigue sin haberla.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Cuándo aparece | Al abrir `delivery.aytencargo.com` si (a) no hay sesión y no hay ubicación en `localStorage`, o (b) hay sesión sin dirección activa con coordenadas y sin ubicación en `localStorage`; y al agregar al carrito si sigue sin ubicación |
| D2 | Opciones del modal | 1) Usar mi ubicación (GPS) · 2) Elegir punto en el mapa · 3) Usar ubicación por defecto (Estadio Jalisco) |
| D3 | Precedencia de ubicación | Dirección activa de la cuenta (si tiene lat/lng) > `localStorage` `ecd_location` > ninguna |
| D4 | Persistencia | Se guarda en `localStorage` (`ecd_location`) con `source`: `"gps" \| "map" \| "default"`. Retrocompatible con el formato `{lat,lng}` actual |
| D5 | Ubicación por defecto | Hardcode en `config.js` (`DEFAULT_LOCATION`), Estadio Jalisco |
| D6 | Validación de rango | Mapa y default validan `in_range` igual que GPS (backend autoritativo) |
| D7 | Landing de marca | Neutral: no muestra el modal (`isBrandHost()`) |
| D8 | Cancelar | Permite navegar sin ubicación; al agregar al carrito se vuelve a pedir. Cancelar **no** muestra toast/error (el aviso vive en el modal); solo los fallos reales de método/verificación muestran error |

## 3. Cambios

- **Frontend**
  - `config.js`: `DEFAULT_LOCATION = { lat: 20.705, lng: -103.3281, label: "Estadio Jalisco" }`.
  - `contexts/LocationContext.jsx`: guardar `{lat,lng,source}`; `prompt()` → abre modal y devuelve `Promise<loc|null>`; `resolvePrompt(loc, source)`; `cancelPrompt()`; `request()` (GPS) se mantiene y lo llama el botón del modal. El provider renderiza `LocationPromptModal`.
  - `components/location/LocationPromptModal.jsx` (nuevo): bottom-sheet con 3 opciones + paso de mapa (reusa `MapSection` con pin central).
  - `hooks/useEffectiveLocation.js` (nuevo): `addressCoords || geoLocation` + `isLoading` de direcciones.
  - `components/location/LocationOnboardingGate.jsx` (nuevo): montado una vez en `App.jsx`; dispara `prompt()` una sola vez si no hay ubicación efectiva.
  - Migrar `HomePage`, `DirectoryPage`, `MapPage`, `BusinessPage`, `ProductSearchModal` y `useRangeGate` a `useEffectiveLocation`.
  - `useRangeGate`: `await prompt()` en vez de `await request()`.
- **Backend**: sin cambios (`orderService.js` ya es autoritativo).

## 4. Criterios de aceptación

- [ ] iPhone Safari: al abrir sin ubicación aparece el modal (sin error automático); "Usar mi ubicación" lanza el prompt nativo desde un tap directo.
- [x] Mapa y default guardan en `localStorage` y validan rango igual que GPS; fuera de rango bloquea con el mensaje actual.
- [x] Con sesión y dirección activa con coordenadas, no aparece el modal y el browsing usa esas coordenadas.
- [x] Cancelar deja navegar sin ubicación; al agregar al carrito vuelve a pedirla.
- [x] Cancelar el modal no dispara toast/error; el error de un método (p. ej. GPS) se muestra dentro del modal.
- [x] `npm run lint` y `npm run build` del frontend pasan.

> Pendiente: verificación manual en iOS Safari antes de mover a `done/` con el commit.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Verificación manual del flujo en móvil (iOS Safari) y desktop.
