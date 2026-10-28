# Plan: mover Envíos dentro de Tienda

> **Estado:** Implementado — commit `d344370`

## Contexto

El tab Envíos solo contiene rango y tiempo de entrega de Aytencargo. Se quiere concentrar
toda la configuración de la tienda en una sola tab.

## Decisiones

- Los campos de envío pasan a Tienda, entre URL y venta directa.
- Comparten el CTA flotante **Aplicar cambios** con marca, URL y venta directa.
- Se elimina el tab y la página Envíos.
- `/admin/:businessId/envios` redirige a Tienda.

## Cambios

- `StorePage.jsx`: agrega rango y tiempo estimado de entrega, validación y guardado unificado.
- `AdminLayout.jsx`: elimina la tab Envíos.
- `App.jsx`: elimina `ShippingPage`, redirige `/envios` a `/tienda`.
- Documentación de diseño e inventario actualizada.

## Criterios de aceptación

- Tienda concentra marca, URL, envíos y venta directa.
- Un solo CTA aplica los cambios pendientes.
- `/envios` redirige a Tienda.
- No queda la tab ni la página Envíos.
- Lint y build del frontend pasan.
