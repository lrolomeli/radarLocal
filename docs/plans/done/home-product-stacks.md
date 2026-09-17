# Plan: sección "Productos" (stacks por negocio) en la home

> **Estado:** Implementado — commit `77de7ca` (repo `ecomdelivery`).

## 1. Contexto

La home tenía "Destacados" (productos destacados globales, `GET /businesses/featured`). Se quiere una sección **Productos** debajo de "Negocios" con hasta 3 filas (stacks), cada una de un negocio, mostrando hasta 5 productos (destacados primero; si no alcanzan, disponibles cualesquiera) y una tarjeta final "Ver más".

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Destacados | Se reemplaza por "Productos" (stacks) |
| D2 | Selección de negocios | Orden del directorio (abiertos → distancia → nombre) |
| D3 | Encabezado | Cada pila lleva logo + nombre del negocio (link a `/:slug`) |
| D4 | Tap en producto | Agrega 1 al carrito (valida abierto/rango/conflicto) y navega al negocio |
| D5 | Cantidad | 1 unidad |

## 3. Cambios

- **Backend**: `storefrontService.listProductStacks` + `GET /api/businesses/product-stacks` (antes de `/businesses/:slug`); `product-stacks` y `featured` en `RESERVED_SLUGS`.
- **Frontend**: `storefrontService.productStacks`; hook `useAddProductToCart`; componente `ProductStack`; `HomePage` sin "Destacados" y con la sección "Productos".
- **Docs**: `file-inventory.md`, `design-rules.md`.

## 4. Criterios de aceptación

- [x] La home muestra hasta 3 stacks de hasta 5 productos (destacados primero) debajo de "Negocios", con tarjeta final "Ver más".
- [x] Cada stack tiene encabezado del negocio y enlaza a su página.
- [x] Tocar un producto agrega 1 al carrito (con validaciones) y navega al negocio.
- [x] Sin negocios/productos, la sección no se muestra.
- [x] `npm run lint` (backend + frontend), `npm run build` y la batería pasan.
