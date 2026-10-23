# Plan: imagen de repartidor en el landing

> **Estado:** Implementado — commit `6ad82ed` (repo `ecomdelivery`).

## 1. Contexto

El landing para invitados (`HomePage` con `!isLoggedIn`) usa hero, buscador, mapa y bloques de
marca, pero no tenía una imagen propia. Se agrega `aytencargo.jpg` como pieza visual entre el
buscador y el mapa.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Ubicación | Sección propia después del hero/buscador y antes de `NearbyBusinesses` |
| D2 | Audiencia | Solo invitados, junto al resto del contenido de marca |
| D3 | Presentación | Solo la imagen, card `rounded-ate-lg` con borde `ate-border`, sin overlay ni copy |
| D4 | Asset | `/images/aytencargo.jpg` dentro de `frontend/public/images/` para servirse en Vite y Docker |

## 3. Cambios

- **Asset**: `frontend/public/images/aytencargo.jpg` (movido desde la raíz del repo) y excepción en `.gitignore` para versionarlo pese al ignore de imágenes runtime.
- **`frontend/src/components/brand/BrandImage.jsx`**: imagen full-width con `alt` descriptivo y `loading="lazy"`.
- **`frontend/src/pages/HomePage.jsx`**: renderiza `BrandImage` para invitados después del buscador.
- **`docs/rules/design-rules.md`**: documenta el componente y su orden en el landing.

## 4. Criterios de aceptación

- [x] La imagen aparece solo para invitados, después del hero/buscador y antes del mapa.
- [x] Se sirve desde `/images/aytencargo.jpg`.
- [x] Sigue el sistema de diseño (`rounded-ate-lg`, `border-ate-border`, sin sombras ni overlays).
- [x] `cd frontend && npm run lint && npm run build` pasa sin warnings nuevos.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Prueba manual como invitado y como usuario logueado.
