# Drag-and-drop de imagen en productos

> **Estado:** Implementado — commit `1e40f05`.
> Lint (frontend) en 0 warnings; backend Jest 177/177; build de frontend OK.

## Contexto

En el formulario de alta/edición de producto (`frontend/src/components/products/ProductForm.jsx`) la imagen solo se puede elegir tocando el tile punteado, que dispara un `<input type="file">` oculto (`pickImage`, líneas 35-41). No existe drag-and-drop en el repo y no hay librería de dropzone instalada.

Se quiere poder **arrastrar una imagen** sobre el tile para cargarla, además del tap existente.

## Decisiones

- **Solo `ProductForm`.** El resto de subidores (marca, IA, evidencia de repartidor) no se toca.
- **HTML5 nativo**, sin dependencias nuevas. Se descarta `react-dropzone`.
- **Sin cambios de backend**: el flujo ya envía un único archivo en el campo `image` y `helpers/images.js` lo procesa a WebP.
- Validación en cliente alineada al backend: `image/*` y ≤ 20 MB (`MAX_UPLOAD_BYTES`).
- Feedback visual con tokens `ate-*` (flat, sin gradientes ni sombras).

## Cambios

### `frontend/src/components/products/ProductForm.jsx`

1. Extraer `applyFile(file)`: valida tipo y tamaño (toast vía `useToast`), setea `file`/`preview`/`clearedImage` y revoca el `blob:` anterior del preview para no filtrar memoria.
2. `pickImage` usa `applyFile` y resetea `event.target.value` para permitir re-elegir el mismo archivo.
3. Estado `dragging` + ref contador `dragDepth` en el contenedor de la fila de imagen; handlers `dragenter`/`dragover`/`dragleave`/`drop` (con `preventDefault`).
4. En drag, el tile usa `border-ate-border-strong`; el tap y `aria-label` se conservan.

### Documentación

- Alta de este plan y fila en `docs/plans/README.md`.

## Criterios de aceptación

- Arrastrar una imagen válida sobre el tile la carga, muestra preview y se guarda con el producto.
- Archivo no-imagen o > 20 MB muestra toast de error y no altera el preview.
- `dragenter`/`dragleave` no parpadean; el highlight desaparece al soltar o salir.
- Tap en el tile sigue abriendo el selector; crear/editar/quitar imagen sin regresiones.
- `npm run lint` (0 warnings) y `npm run build` pasan en `frontend`.
