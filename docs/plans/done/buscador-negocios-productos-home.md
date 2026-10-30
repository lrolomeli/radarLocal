# Plan: buscador de negocios y productos en la home

> **Estado:** Implementado — commit `ab215de`.

## 1. Contexto

El buscador de la home (`frontend/src/pages/HomePage.jsx`) abre `ProductSearchModal`, que solo consulta `GET /businesses/products`. El backend ya expone `GET /businesses?search=`, pero hoy solo filtra por nombre y el modal no lo consume. Se busca que el mismo modal muestre negocios y, debajo, productos.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Presentación | Lista única: primero negocios, después productos (sin encabezados de sección) |
| D2 | Alcance de negocios | Coincidencia por nombre, descripción y categoría |
| D3 | Normalización | Minúsculas y sin acentos; la categoría también se compara con guiones reemplazados por espacios (`frutas-verduras` → `frutas verduras`) |
| D4 | Tocar un negocio | Navega a `/{slug}` y cierra el modal |
| D5 | Tocar un producto | Conserva el comportamiento actual: agrega 1 al carrito |
| D6 | Negocios ocultos del home | Sí aparecen en la búsqueda (no se envía `home=1`) |
| D7 | Errores | Si una consulta falla y la otra responde, se muestra lo disponible; el error solo aparece si fallan ambas |

## 3. Cambios

- **Backend**: `storefrontService.listDirectory` amplía el filtro `search` a nombre, descripción y categoría con normalización.
- **Frontend**: `ProductSearchModal` agrega la consulta de directorio, renderiza negocios + productos en una sola lista y actualiza textos.
- **HomePage**: texto del botón “Buscar negocios o productos…”.
- **Pruebas**: casos de integración para `/businesses?search=` por nombre, descripción y categoría.
- **Docs**: `docs/file-inventory.md`, `docs/rules/design-rules.md` y este plan.

## 4. Criterios de aceptación

- [x] Buscar muestra negocios coincidentes y productos en la misma lista, negocios primero.
- [x] Un negocio coincide por nombre, descripción o categoría (insensible a mayúsculas/acentos).
- [x] Tocar un negocio navega a su página y cierra el modal.
- [x] Tocar un producto agrega 1 al carrito como hoy.
- [x] Estados de carga, vacío y error funcionan sin romper si una de las dos consultas falla.
- [x] `npm run lint` (backend + frontend) y `npm run build` pasan.

## 5. Verificación

- `cd backend && npm run lint && npm test`.
- `cd frontend && npm run lint && npm run build`.
