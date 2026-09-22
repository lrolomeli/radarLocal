# Optimización de imágenes subidas

> **Estado:** Implementado — pendiente de commit

## Contexto

El backend guarda las imágenes subidas (fotos de producto, logo y banner del negocio)
tal cual llegan del cliente. El error de "tamaño de imagen" reportado viene de Multer
(`LIMIT_FILE_SIZE`, 5 MB) traducido en `middleware/errorHandler.js`. No existe ninguna
librería de imágenes, por lo que el archivo original (pesado, con metadatos y sin
orientación corregida) es el que se sirve en el storefront, afectando el render.

## Decisión

Procesar server-side con `sharp`:

- Aceptar hasta **20 MB** de entrada (fotos de celular en alta resolución).
- Normalizar a **WebP** calidad 80, corrigiendo orientación EXIF y descartando metadatos.
- Redimensionar sin recortar (`fit: "inside"`) y sin agrandar imágenes pequeñas
  (`withoutEnlargement: true`), con límites por tipo:

| Tipo | `subDir` | Máximo (fit inside) |
|---|---|---|
| Foto de producto | `productos` | 1200×1200 |
| Logo | `logo` | 512×512 |
| Banner | `banner` | 1920×1080 |

Las imágenes ya existentes **no** se reprocesan; solo aplica a nuevas subidas.

## Cambios

- `backend/package.json`: dependencia `sharp`.
- `backend/helpers/images.js`: `saveImageFile` redimensiona/recomprime con preset por
  `subDir`; lanza `Validation` si el buffer no es una imagen decodificable.
- `backend/routes/admin/brand.js`, `backend/routes/admin/products.js`,
  `backend/routes/super/businesses.js`: límite 20 MB y `fileFilter` de solo imágenes
  (products separa el multer de imagen del de CSV).
- `backend/routes/admin/ai.js`: sin cambios (no persiste la imagen; fuera de alcance).
- Frontend: textos de ayuda en `ProductForm.jsx` y `BrandPage.jsx`.
- Nuevo test `backend/tests/unit/images.test.js`.

## Criterios de aceptación

- Foto de producto 4000×3000 (~12 MB) se acepta y guarda como `.webp` ≤1200px.
- Logo y banner aceptan cualquier resolución y quedan ≤512 / ≤1920×1080 en WebP.
- Archivos >20 MB o que no sean imagen devuelven 400 con mensaje claro.
- `npm run lint` (0 warnings) y `npm run test` pasan.
- `docker compose build backend` compila con sharp en `node:20-alpine`.

## Fuera de alcance

- Thumbnails/variantes separadas por breakpoint (se evaluará después).
- Backfill/optimización de imágenes ya subidas.
