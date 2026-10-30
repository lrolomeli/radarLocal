# Plan: catálogo configurable con/sin imágenes

> **Estado:** Implementado — commit `22b876f`.

## 1. Contexto

Algunos negocios no tienen foto de todos sus productos. Mostrar tarjetas con huecos de imagen
rompe la estética del catálogo. Se necesita un ajuste por negocio para estandarizar la tienda
pública: con imágenes (comportamiento actual) o sin imágenes (solo nombre y precio, agrupado por
categorías).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Campo | `businesses.catalog_images_enabled BOOLEAN NOT NULL DEFAULT true` |
| D2 | Dónde se configura | Tab **Tienda** del panel del negocio, con auto-guardado al tocar el toggle |
| D3 | Modo sin imágenes | Grid de 2 columnas, sin bloque de foto; nombre en serif display, precio y botón de agregar |
| D4 | Alcance | Solo los cards del catálogo; la hoja de detalle, agrupadores y páginas de menú conservan imágenes |
| D5 | Home | Los productos de negocios sin imágenes no aparecen en la portada; el negocio sigue visible con banner/logo |
| D6 | Buscador | Los productos sin imagen sí aparecen, mostrando solo nombre y precio |

## 3. Cambios

- **Backend**
  - Migración `db/migrations/business-catalog-images.sql` + registro en `db/setup.js`.
  - `repositories/businessRepository.js`: campo en `BUSINESS_FIELDS` y en `listForUser`.
  - `routes/admin/business.js`, `routes/admin/businesses.js` y `routes/super/businesses.js`: aceptar/exponer el campo.
  - `services/storefrontService.js`: exponer `catalog_images_enabled`; excluir productos y negocios sin imágenes de `product-stacks` y `featured`; incluir el flag en la búsqueda.
- **Frontend**
  - `pages/admin/StorePage.jsx`: sección **Catálogo** con toggle auto-guardado.
  - `pages/BusinessPage.jsx`: pasa el flag a los cards y refina los encabezados de categoría en modo sin imágenes.
  - `components/storefront/ProductCard.jsx`: variante sin imagen (nombre, precio, agregar).
  - `components/storefront/ProductSearchModal.jsx`: sin recuadro de imagen cuando no aplica.
- **Tests**
  - `tests/helpers/api.js`: `createBusiness` acepta `catalogImagesEnabled`; `createProduct` acepta `image`.
  - `tests/integration/business-catalog-images.test.js`: default, toggle del admin, storefront público, stacks, búsqueda y acceso denegado.
- **Docs**: este plan, `file-inventory.md`, `rules/design-rules.md` y `README.md`.

## 4. Criterios de aceptación

- [x] El negocio activa/desactiva imágenes desde Tienda y el cambio se guarda al instante.
- [x] Sin imágenes, el catálogo público usa grid de 2 columnas solo con nombre y precio por categoría.
- [x] Detalle, agrupadores y menú conservan sus imágenes.
- [x] El negocio sigue visible en home/directorio/mapa, pero sus productos no aparecen en la portada.
- [x] El buscador sigue mostrando esos productos sin recuadro de imagen.
- [x] Los negocios existentes siguen con imágenes por default.
- [x] Lint, Jest y build de frontend pasan.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint + Jest: 47 suites, 350 tests.
  - Frontend lint + build.
  - Synthetic health checks: 4/4.
- Pendiente: prueba manual del toggle y del catálogo sin imágenes en navegador.
