# Plan: buzón de sugerencias y página Nosotros

> **Estado:** Implementado — commit `5e46f7f` (repo `ecomdelivery`).

## 1. Contexto

La landing de invitados solo comunica el servicio. Falta explicar por qué existe Aytencargo, su
origen como emprendimiento, la visión de un reparto justo para negocios y repartidores, y abrir un
canal para que cualquier persona envíe ideas. Se agrega una sección de visión en la landing, una
página pública `/nosotros` y un buzón de sugerencias respaldado por el backend.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Landing | `BrandVision` en la sección de invitados, entre “¿Cómo funciona?” y los pilares de marca |
| D2 | Página dedicada | Ruta pública `/nosotros` bajo `ClientLayout`, con historia, visión, quiénes somos y principios |
| D3 | Envío | Cualquier persona (invitada o logueada) desde un botón que abre `SuggestionModal` |
| D4 | Campos | Mensaje obligatorio (máx. 2000), nombre y contacto opcionales; si hay sesión se vincula la cuenta |
| D5 | Persistencia | Tabla `suggestions`, endpoint público `POST /api/suggestions` con rate limit y auth opcional |
| D6 | Super admin | `GET /api/_super/suggestions` y página `/super/sugerencias` de solo lectura con búsqueda |
| D7 | Descubrimiento | Enlace a `/nosotros` en el drawer y el footer; metadatos de header/SEO por ruta |
| D8 | Privacidad | Se documenta el buzón en el Aviso de Privacidad (versión 1.1) |

## 3. Cambios

- **Backend**: migración `suggestions`, `suggestionRepository`, `routes/suggestions.js`,
  `routes/super/suggestions.js`, `authenticateOptional`, `suggestionLimiter`, montaje en
  `worker.js`/`super/index.js` y pruebas de integración.
- **Frontend**: `suggestionService`, `SuggestionModal`, `SuggestionButton`, `BrandVision`,
  `AboutPage`, `SuperSuggestionsPage`, rutas y navegación.
- **Documentación**: `docs/plans/README.md`, `docs/rules/design-rules.md`,
  `docs/file-inventory.md` y `content/legal/privacy.js`.

## 4. Criterios de aceptación

- [ ] La landing de invitados muestra la visión y un CTA que abre el modal de sugerencias.
- [ ] `/nosotros` explica origen, visión, quiénes somos y principios, y también permite sugerir.
- [ ] Cualquier persona puede enviar una sugerencia; con sesión queda vinculada a su cuenta.
- [ ] El mensaje es obligatorio; nombre y contacto son opcionales y se validan longitudes.
- [ ] El super admin ve la bandeja de solo lectura en `/super/sugerencias` y puede buscar.
- [ ] No hay mutaciones de sugerencias desde el panel super.
- [ ] Lint, build y pruebas de backend pasan sin warnings.

## 5. Verificación

- `cd backend && npm run lint && npm test -- suggestions`.
- `cd frontend && npm run lint && npm run build`.
- Prueba manual: landing como invitado, `/nosotros` con y sin sesión, y bandeja super admin.
