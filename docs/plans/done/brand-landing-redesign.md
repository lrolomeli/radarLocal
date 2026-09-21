# Plan: rediseño de la landing de marca

> **Estado:** Implementado — commit `41f62f1` (repo `ecomdelivery`).

## 1. Contexto

La landing (`frontend/src/pages/brand/BrandHomePage.jsx`, host `aytencargo.com`) explica la marca pero no comunica su misión (comercio local, precio justo, reparto digno) ni reduce el miedo al registro. Se rediseña con un hero, pilares, promesa, directorio, CTA final y footer.

El rango de entrega es configurable por negocio (`delivery_max_distance_km`, default 0.5 km), así que el copy no promete una distancia fija. La landing es neutral: no pide ubicación (la cobertura se valida al agregar, ver `done/coverage-gate-add-to-cart.md`).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Ancho | Mobile-only 480px (regla vigente) |
| D2 | Estética | Fondo claro (de página) + serif display; flat, sin gradientes/sombras/blur |
| D3 | Visual del hero | Fila de proceso (tienda → paquete → bici → casa) + tira de logos reales (solo si hay 3+ con logo) |
| D4 | Registro | Se explica honesto: explorar sin cuenta, registro al final |
| D5 | Rango | "Comercios más cercanos" (sin distancia fija) |
| D6 | Disclaimer | "No operamos los negocios / pueden agotarse" en el hero |
| D7 | Palabra "barrio" | Reemplazada por "vecindario" |
| D8 | Tokens | Nuevo `ate-ink` (pill/CTA, AA); `text-ate-4xl` (40px) disponible |
| D9 | Organización | Secciones extraídas a `components/brand/` |
| D10 | Contraste | Hero y CTA con fondo claro; CTAs en `bg-ate-ink text-white`; sin ámbar con texto oscuro |
| D11 | Eyebrow | "El delivery tapatío" |

## 3. Cambios

- **`index.css`**: tokens `--color-ate-ink: #6b5b4a` y `--text-ate-4xl: 40px`.
- **`components/brand/`**: `BrandHero`, `BrandPillars`, `BrandPromise`, `BrandDirectory`, `BrandCta`, `BrandFooter`.
- **`pages/brand/BrandHomePage.jsx`**: composición + fetch del directorio; header sólido; ancla `#directorio`.
- **Docs**: `design-rules.md`, `file-inventory.md`.

## 4. Criterios de aceptación

- [x] Hero con fondo de página, eyebrow "El delivery tapatío", fila de proceso, titular serif, CTAs, chips, disclaimer y tira de logos condicional.
- [x] Pilares, promesa, directorio buscable, CTA final claro y footer.
- [x] Todo con tokens `ate-*`, flat, mobile-only, targets 44px, contraste AA y jerarquía de headings correcta.
- [x] `npm run lint` y `npm run build` pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Revisión manual de la landing (`?brand=1` en local).
