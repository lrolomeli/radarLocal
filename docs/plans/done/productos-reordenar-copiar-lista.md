# Plan: reordenar productos y copiar lista dentro de Productos

> **Estado:** Implementado — commit `d344370`

## Contexto

El orden de los productos vive en una tab separada y la lista para compartir en otra. Se
quiere concentrar ambas operaciones en Productos y eliminar tabs redundantes.

## Decisiones

- Reordenar desde Productos con flechas sobre cada tarjeta.
- Al reordenar, la vista pasa temporalmente a una columna para que arriba/abajo coincida
  con el orden real; al terminar vuelve el grid.
- Las flechas solo aparecen en modo Reordenar.
- El orden es global y persiste en `display_order`, el mismo campo que usa la tienda pública.
- Copiar lista toma todos los productos disponibles y no agotados, sin importar filtros.

## Cambios

- `AdminLayout.jsx`: eliminar tabs Lista y Orden.
- `ProductsPage.jsx`: modo Reordenar, guardado por flechas y botón Copiar lista.
- Eliminar `ProductOrderPage.jsx` y `ProductListPage.jsx`.
- `App.jsx`: redirigir `/orden` y `/lista` a `/productos`; quitar rutas y lazy imports.
- Documentación de diseño e inventario actualizada.

## Criterios de aceptación

- En Productos se puede activar Reordenar, mover con flechas y ver el mismo orden en la tienda.
- El orden persiste al recargar.
- Las flechas se deshabilitan en los extremos.
- Copiar lista genera el texto enumerado con precio/unidad de productos disponibles.
- No quedan tabs Lista ni Orden.
- Lint y build del frontend pasan.
