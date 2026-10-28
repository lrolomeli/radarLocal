# Plan: unificar Marca dentro de Tienda

> **Estado:** Implementado — commit `d344370`

## Contexto

La identidad del negocio (marca) vive en una tab separada de la configuración de la tienda.
URL y venta directa ya están en Tienda; se quiere concentrar también logo, banner, nombre,
descripción y categoría.

## Decisiones

- Eliminar la tab Marca.
- Mover todo el contenido de Marca a Tienda, antes de URL y venta directa.
- Mantener un único CTA flotante **Aplicar cambios** para marca, URL y venta directa.
- Logo y banner siguen auto-guardándose al subirse.
- `/admin/:businessId/marca` redirige a Tienda.

## Cambios

- `StorePage.jsx`: agrega banner, logo, nombre, descripción y categoría; guardado unificado.
- `AdminLayout.jsx`: elimina la tab Marca.
- `App.jsx`: redirige `/marca` a `/tienda` y elimina `BrandPage`.
- Documentación actualizada.

## Criterios de aceptación

- Tienda concentra marca, URL y venta directa.
- Un solo CTA aplica los cambios pendientes de las tres secciones.
- Logo/banner se guardan al subir.
- `/marca` redirige a `/tienda`.
- Lint y build del frontend pasan.
