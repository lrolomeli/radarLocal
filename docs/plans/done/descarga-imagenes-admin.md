# Descarga de imágenes desde el panel del negocio

> **Estado:** Implementado — commit `4aa7fdd`

## Contexto

El panel del negocio permite subir logo, banner, imágenes de producto y páginas del menú,
pero no ofrece una forma de volver a descargarlas. El admin necesita recuperar esos
archivos (para reutilizarlos, compartirlos o respaldarlos) sin depender de la URL pública.

## Decisiones

- Descarga **imagen por imagen**, sin ZIP ni dependencias nuevas.
- Se descarga el archivo optimizado (WebP) que ya muestra la app; el original subido no se
  conserva.
- Helper compartido `downloadImage(url, filename)` (`fetch` → blob → `<a download>`) con
  fallback a abrir la URL y errores reportados con toast, usado en logo, banner y productos.
  El menú usa enlaces nativos con `download` para evitar cargar la imagen dos veces.
- Nombres legibles: `<slug>-logo.<ext>`, `<slug>-banner.<ext>`,
  `<slug-producto>-<id>.<ext>` y `<slug>-menu-<n>.<ext>`.
- No se agrega endpoint backend: `/images/...` ya es público y el panel conoce las URLs.
- Menú: se completa la descarga dentro de la sección ya existente de la tab **Tienda** y en
  el visor público (`BusinessMenuModal`).

## Cambios

1. `frontend/src/services/upload.js`: `downloadImage` reutilizable.
2. `frontend/src/pages/admin/BrandPage.jsx`: descarga de logo y banner cuando existan.
3. `frontend/src/pages/admin/ProductsPage.jsx`: icono de descarga por producto con imagen.
4. `frontend/src/components/products/ProductForm.jsx`: descarga de la imagen guardada.
5. `frontend/src/pages/admin/StorePage.jsx`: descarga por página del menú.
6. `frontend/src/components/storefront/BusinessMenuModal.jsx`: descarga por página con enlace
   nativo `download`.

## Criterios de aceptación

- Los botones de descarga aparecen solo cuando hay imagen.
- El archivo descargado conserva un nombre legible y funciona en móvil.
- Descargar no modifica la imagen, el producto ni el menú.
- No se afectan las subidas, el orden del menú, el catálogo ni la tienda pública.
- `npm run lint`, pruebas y build pasan; documentación actualizada.
