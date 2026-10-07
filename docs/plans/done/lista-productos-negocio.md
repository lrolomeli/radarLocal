# Plan: lista enumerada de productos del negocio

> **Estado:** Implementado — commit `c026329`.

## 1. Contexto

Un super admin (y también el admin del negocio) necesita **obtener todos los productos disponibles de un negocio** como una **lista enumerada** —`N. Nombre — $precio / unidad`— para compartirla (p. ej. por WhatsApp) y que el cliente elija el **número** del producto que desea ordenar.

Hoy el panel del negocio (`/admin/:id/productos`) muestra los productos con CRUD y búsqueda, pero no una lista plana enumerada ni una forma de copiarla como texto. No se implementa el flujo de armar pedido a partir del número; el pedido se sigue capturando por los canales actuales.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Ubicación | Nuevo tab **"Lista"** en el panel del negocio (`/admin/:businessId/lista`) |
| D2 | Visibilidad | Super admin y admin del negocio (el `RoleRoute allow="admin"` ya admite a ambos) |
| D3 | Formato | Lista plana numerada, sin agrupar por categoría (`1. Nombre … $precio / unidad`) |
| D4 | Filtro | Solo productos **disponibles** (`available = true`) y **no agotados** (`stock` nulo o > 0) |
| D5 | Precio | **Precio base con unidad** (`priceWithUnit`), sin servicio ni envío |
| D6 | Copiar | Botón **"Copiar lista"** que copia el texto plano enumerado (una línea por producto) al portapapeles |
| D7 | Alcance | **Solo frontend**: reutiliza `GET /api/admin/businesses/:id/products?available=true`; sin cambios de backend/API |
| D8 | Alcance funcional | Solo la lista; **no** se implementa el flujo "cliente responde el número → pedido" |

## 3. Cambios

### Frontend
- `pages/admin/ProductListPage.jsx` (nueva): consulta productos (`available: true`) y unidades, filtra agotados, renderiza la lista enumerada y el botón "Copiar lista" con toast.
- `pages/admin/AdminLayout.jsx`: tab "Lista" (`icon: ListOrdered`).
- `App.jsx`: ruta `:businessId/lista`.

### Docs
- `docs/file-inventory.md`: página nueva y tab.

## 4. Criterios de aceptación

- [ ] En `/admin/:id/lista` se ven los productos disponibles enumerados con su precio/unidad a la derecha.
- [ ] "Copiar lista" deja en el portapapeles el texto plano numerado.
- [ ] No aparecen productos no disponibles ni agotados.
- [x] `cd frontend && npm run lint` pasa sin warnings.

## 5. Verificación

- `cd frontend && npm run lint` ✅
- Pendiente: prueba manual en el navegador (verificar el copiado al portapapeles).
