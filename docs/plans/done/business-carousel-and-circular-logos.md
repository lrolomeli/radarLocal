# Plan: carrusel de negocios y logos circulares en la landing y la home

> **Estado:** Implementado — commit `cf7de89` (repo `ecomdelivery`).

## 1. Contexto

La página principal de marca (`aytencargo.com`, `BrandHomePage`) solo tiene hero, pilares, promesa, directorio y CTA. La home de delivery (`HomePage`) tiene buscador, "Tus pedidos en curso", "Negocios" (grid de logos) y "Productos" (pilas por negocio). Se quiere:

1. Un **carrusel visual de negocios** con la foto del banner y el nombre debajo; al tocar, abre el negocio. Como **primera sección** de la landing (arriba del hero) y como sección adicional en la home de delivery.
2. Los **logos de los negocios en contenedores circulares** (estilo avatar con fondo y borde) en la home y en la landing.
3. Renombrar el botón "Pedir ahora" del header de la landing a **"Regístrate"**, apuntando al registro.

No requiere cambios de backend: `GET /api/businesses` (`directory()`) ya devuelve `banner`, `name`, `slug`, `logo`, `is_open` y `distance_km`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Contenido de la card | Banner del negocio (imagen dominante) + nombre **debajo**. Placeholder `Store` sobre `bg-ate-bg-badge` si no hay banner. |
| D2 | Tap en la card | Abre el negocio (`/:slug`). |
| D3 | Selección y orden | Todos los negocios activos; orden del directorio (abiertos → distancia → nombre). |
| D4 | Ubicación en la landing | Primera sección, arriba de `BrandHero`. Reutiliza la query `["brand","directory"]` ya existente. |
| D5 | Ubicación en la home | Se **suma** (se conservan "Negocios" y pilas "Productos"); se inserta después del buscador. **No filtra por rango**, pero ordena por distancia → query propia sin `inRange`. |
| D6 | Comportamiento | Deslizamiento horizontal manual (`overflow-x-auto`), sin autoplay. |
| D7 | Botón header landing | "Pedir ahora" → **"Regístrate"** → `deliveryLink("/auth/register")`. Solo ese botón (el CTA final y "Ay! Te Encargo" no cambian). |
| D8 | Estilo del logo | Avatar circular: `rounded-ate-full` con fondo crema + borde sutil y el logo centrado con padding. |
| D9 | Alcance de los logos | Home de delivery (`BusinessLogoGrid`) + landing (`BrandHero` tira "Ya venden con nosotros" y `BrandDirectory`). La celda "Ver más" del grid también circular. |
| D10 | Límite del carrusel | Máx. 12 tarjetas (`limit` configurable en el componente). |

## 3. Cambios

### Nuevo componente
- `frontend/src/components/storefront/BusinessCarousel.jsx`
  - Presentacional. Props: `businesses`, `isLoading`, `limit = 12`, `renderLink`.
  - `renderLink({ business, className, children, ariaLabel })`:
    - Landing: `<a href={deliveryLink('/'+business.slug)}>`.
    - Home: `<Link to={'/'+business.slug}>`.
  - Estructura: `flex gap-3 overflow-x-auto pb-1 -mx-4 px-4` (mismo patrón que `ProductStack`).
  - Card: `shrink-0 w-56 rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden`.
    - Banner `aspect-[16/10] object-cover` (`bg-ate-bg-badge` + `Store` si no hay banner).
    - Nombre debajo: `p-2.5 text-ate-xs font-semibold text-ate-text-primary truncate`.
  - Estados: skeletons `animate-skeleton-pulse` al cargar; se oculta si no hay negocios.

### Landing
- `frontend/src/pages/brand/BrandHomePage.jsx`
  - Insertar `<BusinessCarousel businesses={businesses} isLoading={isLoading} renderLink={...} />` como primera sección, arriba de `<BrandHero>` (usa la misma query `["brand","directory"]`).
  - Header: cambiar el `<a>` "Pedir ahora" a texto **"Regístrate"** con `href={deliveryLink("/auth/register")}`.

### Home de delivery
- `frontend/src/pages/HomePage.jsx`
  - Nueva query `["storefront","directory-near", location?.lat, location?.lng]` → `storefrontService.directory({ lat, lng })` (sin `inRange`; ya ordena por distancia).
  - Insertar `<BusinessCarousel>` después de la sección del buscador, antes de "Negocios".

### Logos circulares
- `frontend/src/components/storefront/BusinessLogoGrid.jsx`
  - Cada Link: `rounded-ate-full bg-ate-bg-card border border-ate-border`; `BusinessLogo` con `fallbackBg={false}` y padding interno (`p-2`).
  - Celda "Ver más": `rounded-ate-full` + `border border-ate-border`.
- `frontend/src/components/brand/BrandHero.jsx`
  - Logos de "Ya venden con nosotros": `rounded-ate-full bg-ate-bg-card border border-ate-border` con `fallbackBg={false}` (en vez de `rounded-ate-md`).
- `frontend/src/components/brand/BrandDirectory.jsx`
  - Logo de cada fila: `rounded-ate-full bg-ate-bg-card border border-ate-border` con `fallbackBg={false}` (en vez de `rounded-ate-md`).

## 4. Documentación a actualizar (al implementar)
- `docs/file-inventory.md`: agregar `BusinessCarousel.jsx`; actualizar descripciones de `BrandHomePage.jsx`, `HomePage.jsx`, `BusinessLogoGrid.jsx`, `BrandHero.jsx` y `BrandDirectory.jsx`.
- `docs/rules/design-rules.md`: bullets de la home y de la landing (carrusel) y §Marca (ajustar la regla "los contenedores no deben llevar `bg-*` propio" para permitir el avatar circular con fondo/borde).
- `docs/plans/README.md`: mover este plan a `done/` con el/los SHA al terminar.

## 5. Criterios de aceptación
- [ ] Landing: el carrusel de banners es la primera sección; cada card muestra banner + nombre y abre el negocio en delivery.
- [ ] Home: el carrusel aparece arriba de "Negocios" (sin filtrar por rango, ordenado por distancia); se conservan "Negocios" y "Productos".
- [ ] Botón del header de la landing dice "Regístrate" y va a `/auth/register`.
- [ ] Logos en círculos con fondo/borde en la home (grid + "Ver más") y en la landing (hero y directorio).
- [ ] Sin negocios → sección oculta; cargando → skeletons; sin banner → placeholder.
- [ ] `cd frontend && npm run lint && npm run build` pasan.

## 6. Verificación
- Previsualizar con `?brand=1` (landing) y `?app=1` (home) en local.
- `cd frontend && npm run lint && npm run build` (preguntar antes de ejecutar).
- Batería completa opcional con `./scripts/run-all-tests.sh unit` (preguntar antes de ejecutar).
