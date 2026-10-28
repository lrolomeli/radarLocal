# Plan: botón flotante “Aplicar cambios” solo con cambios pendientes

> **Estado:** Implementado — commit `78acc0c`

## Contexto

Los formularios de ajustes muestran siempre un botón de guardado al final. En móvil ocupa
espacio aunque no haya cambios y no deja claro cuándo hay algo pendiente de aplicar.

## Decisiones

- Reemplazar los botones fijos de guardado por un único CTA flotante **Aplicar cambios**.
- Mostrarlo solo cuando el formulario difiere de los valores cargados.
- Ocultarlo al revertir los cambios o después de guardar correctamente.
- Mantenerlo visible si el guardado falla.
- Aplicarlo a formularios de página completa; los modales conservan su botón interno.
- Los campos que ya se auto-guardan (logo, banner, menú, pausa de tienda) no cuentan como
  cambios pendientes.

## Cambios

- Nuevo `frontend/src/ui/ApplyChangesBar.jsx`: CTA flotante con safe area, estado de guardado
  y variante de escritorio abajo a la derecha.
- `super/SettingsPage.jsx`: baseline inicial de todos los ajustes y botón flotante.
- `admin/StorePage.jsx`: venta directa.
- `admin/BrandPage.jsx`: nombre, descripción y categoría.
- `admin/SchedulePage.jsx`: horarios y zona horaria.
- `admin/ShippingPage.jsx`: rango y tiempo de entrega.
- `admin/LocationPage.jsx`: dirección y pin.
- `admin/UrlPage.jsx`: slug.

## Criterios de aceptación

- Sin cambios, no aparece ningún CTA de guardado.
- Al modificar cualquier campo aplicable, aparece **Aplicar cambios**.
- Al revertir manualmente, desaparece.
- Al aplicar correctamente, guarda, muestra el toast y desaparece.
- Si hay error de validación, permanece visible.
- Funciona en móvil con el área segura inferior y en escritorio abajo a la derecha.

## Verificación

- Lint y build del frontend.
- Prueba manual por página: sin cambios, con cambios, revertir, aplicar y error.
