# Plan: profesionalización UI/UX (aspecto y accesibilidad)

> **Estado:** Implementado — commit `3a14014`. Fases 1–4; verificación manual de teclado/lector y Lighthouse pendiente.

## 1. Contexto

Auditoría del frontend (122 componentes) para elevar la calidad percibida y cumplir accesibilidad. Hallazgos principales:

- `text-ate-text-primary` (#8b7b6a) da 3.61:1 sobre `bg-page` y 4.00:1 sobre cards: falla AA en 342 usos, incluidos cuerpos de texto.
- 86 CTAs usan `bg-ate-black` + blanco (4.09:1), cuando `design-rules.md` ya pide `bg-ate-ink` (6.52:1).
- `--color-ate-green` y `--color-ate-black` son el mismo #8b7b6a: no existe verde de éxito y "Abierto"/"Cerrado" comparten color.
- 21 de 26 modales no cierran con `Escape`, no atrapan el foco ni lo devuelven.
- Toasts sin `role="status"`/`aria-live`.
- Deriva del design system: `backdrop-blur`, `shadow-lg`, overlays `bg-black/45`, colores de mapas fuera de paleta, íconos sin escala, `Inter` declarada pero no cargada.
- Sin `document.title` por ruta, meta description, Open Graph, manifest/PWA, ErrorBoundary ni página 404. Solo `MapPage` es lazy.
- Loading/empty states inconsistentes y microcopy mezclado con inglés.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Contraste | Oscurecer tokens para AA: `text-primary #6b5b4a`, `black #6b5b4a`, `ink #5f5142`, verde `#2e7d32`, ámbar `#a35400`, rojo `#c62828` |
| D2 | CTAs | Migrar a `bg-ate-ink` (texto blanco AA) |
| D3 | Modales | Primitivos `ui/Dialog.jsx` y `ui/Sheet.jsx` + `hooks/useModalA11y.js` (Escape, focus trap, scroll lock, retorno de foco) |
| D4 | Tipografía | Inter vía Google Fonts con `preconnect` + `display=swap`; Georgia se mantiene para display |
| D5 | Sitemap | Sin `sitemap.xml` por ahora; solo SEO on-page + PWA |
| D6 | Ritmo | Una fase por entrega, con revisión y `lint`/`build` entre cada una |
| D7 | Overlays y mapas | Nuevos tokens `ate-overlay` y `ate-info`; pins abierto/cerrado distinguibles también por forma/icono |

## 3. Fases

### Fase 1 — Accesibilidad y semántica (en curso)

- Tokens AA en `frontend/src/index.css`.
- `components/ui.jsx`: `primaryBtn`/`secondaryBtn` con `bg-ate-ink`.
- Migrar los 86 `bg-ate-black text-white`.
- `ui/Dialog.jsx`, `ui/Sheet.jsx`, `hooks/useModalA11y.js`.
- Migrar los 26 modales.
- `contexts/ToastContext.jsx`: `role="status"`/`aria-live`, iconos y cierre.
- Actualizar `docs/rules/design-rules.md`.

### Fase 2 — Coherencia visual

- Quitar `backdrop-blur`, `shadow-lg` y overlays crudos.
- Llevar mapas a la paleta `ate-*`.
- Escala de íconos y de tamaños.
- Inter en `index.html`.
- Componentes compartidos `Skeleton`, `EmptyState`, `ErrorState`, `Badge`.

### Fase 3 — Shell profesional y SEO

- `usePageMeta` con título/description/OG/Twitter/canonical por ruta.
- `manifest.webmanifest`, apple-touch-icon, theme-color.
- `ErrorBoundary` global y `pages/NotFoundPage.jsx` con ruta `*`.
- Code splitting por área (admin, super, driver, checkout) y fallback de Suspense con skeleton.

### Fase 4 — Pulido UX

- Empty states con icono, copy y CTA.
- Microcopy 100% español.
- Título del negocio en el header de `BusinessPage`.
- Imágenes con dimensiones/aspecto, `decoding="async"` y lazy loading.
- Banner offline y feedback de navegación.

## 4. Criterios de aceptación

- [x] Fase 1: texto normal ≥4.5:1; 0 modales sin Escape/focus trap; toasts anunciables; `npm run lint` 0 warnings y build OK.
- [x] Fase 2: sin clases fuera de tokens salvo casos documentados; headers/barras opacos; loading/empty/error unificados.
- [x] Fase 3: cada ruta con título/meta único; 404 y crash con UI; manifest/PWA y code splitting.
- [x] Fase 4: sin textos en inglés visibles; sin saltos de layout perceptibles; vacíos con acción.

## 5. Verificación

- `./scripts/run-all-tests.sh unit --quiet` ✅ (backend, frontend y health checks 4/4; commit `3a14014`).
- `cd frontend && npm run lint && npm run build` ✅ (0 warnings; chunk inicial reducido de 1.43 MB a ~656 kB con code splitting).
- Revisión manual pendiente: teclado, lector de pantalla y Lighthouse móvil.

## 6. Riesgos

- Cambio de tokens altera la percepción de marca (mitigado: solo tokens, sin layout).
- Migrar 26 modales es el mayor churn: checklist visual por modal.
- Inter requiere red externa; fallback al sistema garantizado.
