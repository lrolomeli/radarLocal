# Plan: URL en Tienda y Menú como tab propio

> **Estado:** Implementado — commit `d344370`

## Contexto

El panel del negocio separa la URL en su propia tab y el menú vive dentro de Marca. Se
quiere agrupar la URL con la configuración de la tienda y dar al menú una tab independiente.

## Decisiones

- La URL se edita dentro de Tienda junto a la venta directa.
- Un único CTA flotante **Aplicar cambios** guarda URL y/o venta directa.
- El menú del negocio pasa a una tab propia después de Productos.
- La pausa de tienda sigue auto-guardándose fuera del CTA.
- La ruta antigua `/admin/:businessId/url` redirige a Tienda.

## Cambios

- `AdminLayout.jsx`: tabs Pedidos, Productos, Menú, Tienda, Horarios, Ubicación y Envíos.
- Nuevo `pages/admin/MenuPage.jsx`: subida múltiple, miniaturas, orden, descarga y
  eliminación de páginas del menú.
- `StorePage.jsx`: agrega edición de slug, validación y guardado unificado con venta directa; después absorbe también Marca.
- `BrandPage.jsx`: se elimina al integrar su contenido en Tienda (ver `tienda-marca-unificada.md`).
- `App.jsx`: nueva ruta `:businessId/menu`; `/url` redirige a `/tienda`; eliminar `UrlPage`.
- Documentación de diseño e inventario actualizada.

## Criterios de aceptación

- Menú aparece como tab propio después de Productos.
- La URL se edita y guarda desde Tienda.
- URL y venta directa comparten un solo CTA cuando hay cambios en cualquiera.
- `/admin/:businessId/url` redirige a Tienda.
- Marca ya no contiene el menú y después se integra completa en Tienda.
- Lint y build del frontend pasan.
