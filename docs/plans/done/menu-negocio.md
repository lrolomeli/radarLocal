# Menú del negocio como imágenes

> **Estado:** Implementado — commits `4aa7fdd`, `e4c6a8a`

## Contexto

Los negocios necesitan mostrar su menú (carta, promociones, páginas escaneadas) dentro de
su página pública. Hoy el catálogo solo lista productos uno por uno y no existe un lugar
para publicar una imagen de menú completa. El negocio debe poder subirlo desde su panel y
el cliente debe poder consultarlo y descargarlo.

## Decisiones

- Se soportan **varias imágenes/páginas** por negocio, ordenables.
- La administración vive en la tab **Tienda** del panel del negocio.
- La página pública muestra una **card con la primera página como vista previa**; al
  tocarla se abre un visor con todas las páginas.
- La descarga es **página por página** con el helper compartido `downloadImage`
  (`fetch` → blob → `<a download>`, ver `descarga-imagenes-admin.md`). No se agregan
  dependencias de ZIP ni PDF.
- Las imágenes se procesan con `sharp` y se guardan como WebP con el preset `menu`
  (máximo 1600 × 2400, sin agrandar).
- Máximo **20 páginas** por negocio.
- Los archivos se guardan en `images/<slug>/menu/`, igual que logo, banner y productos.

## Backend

1. Migración `business-menu-images.sql` + registro en `db/setup.js`.
   - Tabla `business_menu_images` (`business_id` con `ON DELETE CASCADE`, `position`).
2. Repositorio `src/repositories/menuImageRepository.js`.
   - Listar ordenado, crear lote, eliminar y reordenar.
3. Servicio `src/services/businessMenuService.js`.
   - Validar máximo de páginas, guardar con `saveImageFile` y eliminar el archivo físico.
4. Rutas `routes/admin/menu.js` montadas en `routes/admin/index.js`:
   - `GET /businesses/:id/menu`
   - `POST /businesses/:id/menu` (multipart `images`)
   - `PUT /businesses/:id/menu/order`
   - `DELETE /businesses/:id/menu/:imageId`
5. `helpers/images.js`: preset `menu` y helper seguro `removeImageFile`.
6. `storefrontService.getStorefront` devuelve `menu_images`.
7. Pruebas:
   - Unitarias del preset en `tests/unit/images.test.js`.
   - Integración `tests/integration/business-menu.test.js` (subida, orden, borrado de la
     fila y del archivo físico, orden en el storefront y 403 para usuarios ajenos).

## Frontend

1. `services/adminService.js`: listar, subir, reordenar y eliminar páginas.
2. `pages/admin/StorePage.jsx`: sección "Menú del negocio" con subida múltiple, miniaturas,
   flechas de orden, eliminar, descarga por página con `downloadImage` y contador `N/20`.
3. `components/storefront/BusinessMenuModal.jsx`: bottom sheet con todas las páginas y
   descarga individual con `downloadImage`.
4. `pages/BusinessPage.jsx`: card de vista previa (primera página) con barra inferior
   "Ver menú" y contador de páginas; abre el visor.

## Documentación

- `docs/file-inventory.md`: migración, repositorio, servicio, ruta, componente y cambios en
  `StorePage`/`BusinessPage`.
- `docs/rules/backend-rules.md`: preset `menu` y endpoints del menú.
- `docs/rules/design-rules.md`: card y visor del menú.

## Criterios de aceptación

- El admin puede subir, ver, ordenar y eliminar páginas del menú.
- El menú solo se muestra en la página pública si existen imágenes.
- El visor respeta el orden y permite descargar cada página.
- No se afectan logo/banner, catálogo, carrito ni pedidos.
- `npm run lint`, pruebas y build pasan.
