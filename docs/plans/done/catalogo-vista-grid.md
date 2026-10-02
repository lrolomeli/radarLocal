# Plan: vista grid del catálogo (por defecto) con toggle grid/lista

> **Estado:** Implementado — commit `1f7d766`.

## 1. Contexto

En la página del negocio (`BusinessPage`) los productos de cada categoría se muestran solo como filas horizontales (`ProductRow`), donde el nombre y el precio pesan más que la imagen. Se quiere una vista **grid de 2 columnas** que dé protagonismo a la imagen, que sea la **vista por defecto**, y poder **alternar** con la vista lista actual recordando la preferencia del usuario.

Precedente visual: `pages/admin/ProductsPage.jsx` (grid 2 columnas con imagen `aspect-square`, estrella de destacado y overlay "Agotado").

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Vista default | Grid; si hay preferencia guardada, se respeta |
| D2 | Columnas | 2 columnas, imagen `aspect-square` |
| D3 | Toggle | Segmented control de 2 iconos (`LayoutGrid` / `List`) a la derecha en la fila de categorías |
| D4 | Persistencia | `localStorage["ecd_catalog_view"]` = `"grid"` \| `"list"` |
| D5 | Reset de sesión | No se limpia al logout (preferencia de UI) |
| D6 | Botón agregar en grid | Debajo, a la derecha del precio; mismo estilo crema + borde/icono `ate-ink` + `ShoppingCartPlus` |
| D7 | Card grid | Imagen cuadrada clicable, estrella de destacado, overlay "Agotado"; abre `ProductSheet` |
| D8 | Nombre/descripción | Nombre `text-ate-xs line-clamp-2`; sin descripción |
| D9 | Agrupadores | Sin cambios (carrusel horizontal) |
| D10 | Alcance del toggle | Solo las secciones de productos |

## 3. Cambios

- **Nuevo** `frontend/src/components/storefront/ProductCard.jsx`: card grid 2 columnas con imagen `aspect-square`, destacado, overlay "Agotado", nombre, precio + unidad y botón de carrito esquinado.
- `frontend/src/pages/BusinessPage.jsx`: estado `viewMode` persistido en `ecd_catalog_view`; toggle `LayoutGrid`/`List` junto a las categorías; render condicional `ProductCard` (grid) o `ProductRow` (lista); skeleton de carga en grid.
- `docs/rules/design-rules.md`: documentar card grid, toggle y clave de persistencia.
- `docs/file-inventory.md`: agregar `storefront/ProductCard.jsx` y actualizar `BusinessPage.jsx`.
- **Sin cambios**: `ProductRow.jsx`, `ProductSheet.jsx`, `GroupingPicker.jsx`, lógica de carrito y backend.

## 4. Criterios de aceptación

- [x] El catálogo abre en grid de 2 columnas con la imagen predominante.
- [x] El toggle alterna grid/lista y la preferencia persiste tras recargar.
- [x] Cambiar de categoría mantiene la vista elegida.
- [x] Productos agotados: overlay y botón deshabilitado; grid y lista abren el mismo `ProductSheet`.
- [x] `npm run lint` y `./scripts/run-all-tests.sh unit` pasan.

Cambios extra incluidos en el mismo commit: botón de carrito compacto en `ProductRow`, horario junto al tag de estado (`BusinessHours` chip + `BusinessHoursWeek`) y sección sin categoría con icono `Shapes`.

## 5. Verificación

- Manual: grid/lista, persistencia, agotado, destacado, sin foto, categoría única/varias, precio con unidad.
- `frontend`: `npm run lint` + build según `scripts/run-all-tests.sh`.
