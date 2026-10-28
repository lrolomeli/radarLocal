# Plan: simplificación del panel del negocio (productos, tienda y marca)

> **Estado:** Implementado — commit `78acc0c`

## Contexto

El panel del negocio acumula 11 tabs horizontales en móvil. Varias operaciones no están
donde el administrador las busca: el menú del negocio vive en Tienda, la venta directa en
Envíos y las herramientas de importación en un tab aparte. Además, el catálogo global dejó
de ser útil para el flujo actual.

## Decisiones

- Mantener por ahora la estructura general de tabs; no se rediseña la navegación superior.
- Mover **Menú del negocio** de Tienda a Marca.
- Mover **Venta directa de la tienda** de Envíos a Tienda.
- Mover **Importar CSV / Exportar CSV / Importar con IA** a la vista de Productos como
  botones compactos.
- Eliminar el tab **Importar** y redirigir su URL a Productos.
- Eliminar por completo el **catálogo global**: UI del negocio, tab del super admin,
  servicios, rutas, repositorio, seed, JSON, imágenes y tablas/columnas de la base de datos.
- Conservar `CatalogRequestNotice` (aviso público de WhatsApp), que no pertenece al
  catálogo global.

## Cambios

### Productos

- `ProductsPage.jsx`: agregar acción de importar CSV, exportar CSV e importar con IA en una
  fila compacta de botones.
- Reutilizar los endpoints existentes de CSV y AI.
- Eliminar `ImportPage.jsx` y su ruta; redirigir `/admin/:businessId/importar` a Productos.

### Catálogo global

- Frontend: eliminar `CatalogPage.jsx`, `CatalogImportModal.jsx`, `catalogService.js`;
  dejar `adminAiService.js` solo con las funciones de IA.
- Super admin: quitar la tab Catálogo y redirigir `/super/catalogo`.
- Backend: eliminar rutas admin/super de catálogo, repositorio y seed; quitar
  `products/import-from-catalog`; limpiar `catalog_id`, `listCatalogIds` y el seed del boot.
- Base de datos: migración para eliminar el índice y la columna `catalog_id`, la tabla
  `catalog_products` y el marcador `catalog-seed-v1`; actualizar `init.sql` para bases nuevas.
- Eliminar `backend/data/catalogs/` y `frontend/public/images/catalogs/`.

### Tienda y marca

- `StorePage.jsx`: conservar el estado de la tienda y agregar la configuración de venta
  directa con guardado propio.
- `BrandPage.jsx`: agregar el bloque de menú del negocio con subida múltiple, orden,
  descarga y eliminación.
- `ShippingPage.jsx`: dejar solo la configuración de entrega de Aytencargo.

### Documentación

- Actualizar reglas de diseño/backend, inventario de archivos, comandos, quick start y README.
- Registrar este plan en `docs/plans/README.md` mientras esté en implementación.

## Criterios de aceptación

- En Tienda se controla la pausa y la venta directa.
- En Marca se editan identidad, imágenes y menú del negocio.
- En Productos se importa/exporta CSV y se importa con IA sin cambiar de tab.
- No existe la tab Importar ni la tab Catálogo.
- No quedan referencias funcionales al catálogo global ni al seed.
- La app compila y el lint pasa sin warnings.
