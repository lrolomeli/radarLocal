# Plan: home y landing unificados en aytencargo.com

> **Estado:** En implementación.

## 1. Contexto

El QR del folleto abre `aytencargo.com`, que hoy es una landing de marca separada de la app de delivery (`delivery.aytencargo.com`). El usuario debe saltar de dominio para pedir, y el landing no muestra los negocios cercanos ni el mapa.

Se quiere una sola experiencia en `aytencargo.com`: el home y el landing fusionados, con negocios, productos, mapa y textos de marca. La ubicación solo se solicita con el botón **“Ver negocios cerca de mí”**. `delivery.aytencargo.com` redirige a `aytencargo.com`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Dominio | Todo vive en `aytencargo.com`; `delivery.aytencargo.com` responde 301 |
| D2 | Home | Una sola página con hero de marca, buscador, ubicación, mapa, negocios y productos |
| D3 | Ubicación | Solo con botón explícito; nunca automática |
| D4 | Mapa | Previsualización compacta con pines de logos; fallback a grid de logos sin API key |
| D5 | Negocios | Carrusel “Cerca de ti” ordenado por abierto/distancia |
| D6 | Productos | Stacks de productos con add-to-cart |
| D7 | Textos | Hero + “¿Cómo funciona?” + pilares/promesa para invitados |
| D8 | Registro | Una pantalla conservando el flujo por pasos detrás de una bandera |
| D9 | Domicilio | GPS + confirmar en 2 toques |
| D10 | Sesión | El 301 implica que usuarios con sesión en delivery vuelven a iniciar sesión |

## 3. Cambios

### Dominio y routing
- `frontend/src/App.jsx`: eliminar `isBrandHost()` y `BrandHomePage`; un solo árbol de rutas.
- `frontend/src/config.js`: retirar `BRAND_HOSTS`, `DELIVERY_URL`, `isBrandHost` y `deliveryLink`.
- `deploy/nginx/ecomdelivery.conf`: 301 de `delivery.aytencargo.com` a `https://aytencargo.com$request_uri` conservando `/healthz`.
- `.env.example`, `README.md`, `docs/guides/quick-start.md`: retirar `VITE_BRAND_HOSTS`/`VITE_DELIVERY_URL`; `APP_URL=https://aytencargo.com`.

### Home + landing
- `frontend/src/pages/HomePage.jsx`: hero, buscador, ubicación, mapa, carrusel cercano, pedidos activos, productos, marca y footer.
- `frontend/src/components/home/HomeHero.jsx` (nuevo).
- `frontend/src/components/home/NearbyBusinesses.jsx` (nuevo; incluye la previsualización del mapa).
- `frontend/src/components/home/BrandSteps.jsx` (nuevo).
- Reusar `BrandPillars`, `BrandPromise`, `BrandFooter`.
- Eliminar `pages/brand/BrandHomePage.jsx`, `components/brand/BrandHero.jsx`, `BrandDirectory.jsx`, `BrandCta.jsx` si quedan sin uso.

### Mapa
- `frontend/src/components/storefront/BusinessMap.jsx`: pines con el logo sobre un badge circular, selección, modo preview y `gestureHandling="cooperative"`.
- Fallback a grid de logos si falta `VITE_GOOGLE_MAPS_API_KEY`.

### Registro y domicilio
- `frontend/src/pages/RegisterPage.jsx`: una pantalla con bandera para conservar los pasos.
- `frontend/src/pages/LoginPage.jsx`, `GuestRoute.jsx`, `PrivateRoute.jsx`, `RoleRoute.jsx`: continuidad con `from`.
- `frontend/src/pages/CartPage.jsx`, `CheckoutPage.jsx`, `AddressRequiredModal.jsx`, `AddressWizard.jsx`: GPS directo + guardar sin pasar por el mapa.

## 4. Criterios de aceptación

- [ ] `aytencargo.com/` muestra marca, buscador, ubicación, mapa, negocios y productos.
- [ ] `delivery.aytencargo.com` responde 301 a `aytencargo.com` conservando la ruta.
- [ ] Sin ubicación se muestra Guadalajara y todos los negocios; el botón activa la ubicación.
- [ ] Con ubicación se ordenan abiertos/cercanos y el mapa muestra pines de logos.
- [ ] Tocar un pin muestra la tarjeta del negocio y permite pedir.
- [ ] Se puede agregar un producto desde el home y el carrito persiste en el mismo dominio.
- [ ] Registro en una pantalla conserva el flujo por pasos.
- [ ] Login/registro vuelven al carrito o checkout.
- [ ] Domicilio con GPS se guarda en 2 toques.
- [ ] Fallback sin Google Maps.
- [ ] `npm run lint`, build y tests pasan.

## 5. Verificación

- `npm run lint` y `npm run build` del frontend pasan sin warnings de lint.
- Backend sin cambios de código; no se ejecutaron sus tests.
- Pendiente: validar manualmente el 301, el mapa con la API key real y el flujo QR → pedido en móvil.

## 6. Riesgos

- El 301 pierde la sesión/carrito existente en `delivery.aytencargo.com`.
- La API key de Google Maps debe permitir `aytencargo.com` en sus restricciones de referrer.
- Hay cambios sin commitear de los planes de dirección; se construye sobre ellos sin revertirlos.
