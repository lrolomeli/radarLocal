# Plan: aviso de negocio faltante en la home

> **Estado:** Implementado — commit `5e46f7f` (repo `ecomdelivery`).

## 1. Contexto

La home (también landing de marca) lista los negocios cercanos y sus productos, pero un cliente
puede querer ordenar de un negocio que todavía no aparece en la plataforma. Se agrega un card
orgánico justo después de “Cerca de ti” para invitarlo a preguntar por ese negocio y transmitir
que, si está dentro del rango de cobertura, se le lleva.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Ubicación | Justo después de `NearbyBusinesses` y antes de “Productos”, en la home compartida |
| D2 | Audiencia | Todos los usuarios (invitados y logueados) |
| D3 | Contacto | Reusar `VITE_SUPPORT_WHATSAPP` vía `businessRequestLink()` en `config.js` |
| D4 | Sin variable configurada | Se muestra solo el texto informativo, sin enlace inválido |
| D5 | Diseño | Card `bg-ate-bg-card` con borde, icono `Store` y CTA pastilla `bg-ate-ink`; sin estados ni lógica de backend |

## 3. Cambios

- **`frontend/src/config.js`**: nuevo `businessRequestLink()` con mensaje precargado.
- **`frontend/src/components/home/BusinessRequestNotice.jsx`**: card con título, texto y CTA de WhatsApp.
- **`frontend/src/pages/HomePage.jsx`**: renderiza el card después de `NearbyBusinesses`.
- **`docs/rules/design-rules.md`** y **`docs/file-inventory.md`**: documentación del card.

## 4. Criterios de aceptación

- [ ] El card aparece debajo de “Cerca de ti” para invitados y logueados.
- [ ] Con `VITE_SUPPORT_WHATSAPP`, el CTA abre WhatsApp con mensaje precargado.
- [ ] Sin la variable, no se renderiza ningún enlace inválido.
- [ ] Solo usa tokens `ate-*` y respeta el ancho móvil de la home.
- [ ] Lint y build del frontend pasan sin warnings.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Prueba manual con la variable configurada y vacía, como invitado y con sesión.
