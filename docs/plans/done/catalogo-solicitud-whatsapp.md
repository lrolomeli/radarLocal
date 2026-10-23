# Plan: aviso de solicitud de productos por WhatsApp en el catálogo

> **Estado:** Implementado — commit `e8b45c9` (repo `ecomdelivery`).

## 1. Contexto

La página pública del negocio (`frontend/src/pages/BusinessPage.jsx`, ruta `/:slug`) muestra el
catálogo en dos vistas (grid y lista). Los catálogos pueden estar incompletos o desactualizados y
el cliente no tiene forma de pedir un producto que no aparece. Se agrega un aviso debajo del
catálogo para solicitar cualquier producto del negocio por WhatsApp.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Contacto | Reusar `VITE_SUPPORT_WHATSAPP` (`SUPPORT_WHATSAPP` en `config.js`), ya usado por el menú lateral |
| D2 | Alcance | Solo la página del negocio, debajo del grid/lista de productos |
| D3 | Catálogo vacío | El aviso se muestra siempre, incluso cuando no hay productos publicados |
| D4 | Mensaje de WhatsApp | Precargado con el nombre del negocio (`catalogRequestLink(businessName)`) |
| D5 | Sin variable configurada | Se muestra el texto del aviso sin CTA (sin enlace inválido) |

## 3. Cambios

- **`frontend/src/config.js`**: `supportLink(message?)` acepta un mensaje opcional (default actual) y se agrega `catalogRequestLink(businessName)`.
- **`frontend/src/components/storefront/CatalogRequestNotice.jsx`**: card con título, texto y CTA "Pedir por WhatsApp".
- **`frontend/src/pages/BusinessPage.jsx`**: renderiza el aviso después del catálogo.
- **`.env.example`**, `docs/rules/design-rules.md`, `docs/guides/quick-start.md`: documentación de la variable y del aviso.

## 4. Criterios de aceptación

- [x] El aviso aparece debajo del catálogo en vista grid y lista.
- [x] También se muestra cuando el negocio no tiene productos publicados.
- [x] El CTA abre WhatsApp con mensaje precargado que incluye el nombre del negocio.
- [x] Sin `VITE_SUPPORT_WHATSAPP` no se renderiza ningún enlace inválido.
- [x] `cd frontend && npm run lint && npm run build` pasa sin warnings.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Prueba manual con la variable configurada y vacía, en grid, lista y catálogo vacío.
