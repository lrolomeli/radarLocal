# Plan: tiendas de autoservicio con pickup y domicilio Aytencargo

> **Estado:** Implementado — commit `06e5e4c`, branch `feat/tiendas-autoservicio`.

## 1. Contexto

Hoy cualquier cuenta puede crear un negocio, pero este nace **inactivo** y no es
público hasta que el super admin lo publica. El pickup y la entrega propia requieren
la aprobación de “tienda independiente” (`self_fulfillment_status`), y el cliente
paga una comisión de plataforma del 5% además del envío.

Se quiere abrir la plataforma para que cualquier persona pueda:

1. Registrarse y crear su perfil.
2. Crear su tienda y publicarla de inmediato.
3. Cargar sus productos.
4. Vender con **pickup en el local** por defecto.
5. Activar **domicilio con repartidor de Aytencargo** cuando lo necesite.
6. Compartir un enlace/botón hacia su tienda desde su propia página.

El repartidor es el único que cobra servicio y sigue definiendo su precio. No hay
comisión de plataforma por pedido.

## 2. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Publicación | Alta y publicación inmediatas; el super admin puede despublicar/suspender después |
| D2 | Entrega | Toda tienda nace en pickup; el domicilio con Aytencargo es opt-in |
| D3 | Pickup + domicilio | Si el negocio activa domicilio, el cliente puede elegir domicilio o pickup |
| D4 | Cobro | Se elimina la comisión de plataforma; total = productos + servicio del repartidor − descuento |
| D5 | Repartidor | Recibe el 100% de `service_amount`; conserva su precio por bloques y su comisión como parte de su precio |
| D6 | Tiendas existentes | Migran a pickup por defecto y `delivery_enabled = false` |
| D7 | Canal `store` | Se retira para pedidos nuevos; los pedidos históricos se conservan y siguen siendo legibles |
| D8 | Enlace | Botón/enlace copiable y QR hacia `aytencargo.com/<slug>`; snippet HTML para su web |
| D9 | Pedidos | El negocio los recibe en `/admin/:id/pedidos`, por correo/WhatsApp y SSE |
| D10 | Comisión histórica | No se reescriben pedidos ni cargos históricos |

## 3. Modelo de datos

### Migración `backend/db/migrations/business-delivery-pickup.sql`

- `businesses.delivery_enabled BOOLEAN NOT NULL DEFAULT false`.
- `businesses.pickup_enabled` default `true` para negocios nuevos.
- Backfill: `UPDATE businesses SET pickup_enabled = true;`.
- Backfill: `UPDATE businesses SET delivery_enabled = false;`.
- Retirar el canal de entrega propia de pedidos nuevos: `UPDATE businesses SET direct_sales_enabled = false;`.
- Dejar la comisión de plataforma en 0: actualizar el setting `platform_fee_rate` a `0`.
- Registrar la migración en `backend/db/setup.js`.

No se borran columnas legacy (`direct_*`, `self_fulfillment_status`,
`platform_fee_*`) para conservar historial y compatibilidad.

## 4. Backend

### Alta y publicación

- `backend/routes/businesses.js`:
  - `POST /api/businesses` crea con `active: true`, `published_at: now()`,
    `publication_requested_at: null`.
  - Eliminar la comprobación de solicitud pendiente y el error
    `business_request_pending` para el alta normal.
  - Mantener aceptación de términos y asignación del creador como admin.
  - Notificar al super admin del negocio nuevo sin bloquear la publicación.
- `backend/helpers/business.js`:
  - Agregar `delivery_enabled` y `pickup_enabled` al mapeo de alta/edición.
  - Mantener `parseDirectSalesFields` solo por compatibilidad; no usarlo en el flujo nuevo.
- `backend/src/repositories/businessRepository.js`:
  - Agregar `delivery_enabled` a `BUSINESS_FIELDS`.

### Configuración del negocio

- `backend/routes/admin/business.js`:
  - Aceptar `delivery_enabled` y `pickup_enabled` sin exigir
    `self_fulfillment_status = approved`.
  - Eliminar el bloqueo por “tienda independiente”.
  - Mantener `orders_paused`, `catalog_images_enabled`, marca, URL, horario y ubicación.
- `backend/src/services/storefrontService.js`:
  - Exponer `delivery_enabled` y `pickup_enabled` reales.
  - Mantener `direct_sales_enabled` como legacy en la respuesta para no romper clientes viejos.

### Canales de cumplimiento

- `backend/src/services/storeFulfillmentService.js`:
  - Canales nuevos: `aytencargo` y `pickup`.
  - `pickup` disponible si `pickup_enabled = true`, sin aprobación.
  - `aytencargo` disponible si `delivery_enabled = true`.
  - `store` se rechaza para pedidos nuevos; se conserva `advanceStoreOrder` para pedidos históricos.
  - `resolveFulfillmentChannel` recibe el negocio y, sin canal explícito, usa
    `aytencargo` si `delivery_enabled`, si no `pickup`.
- `backend/src/services/orderCheckoutService.js`:
  - Validar canal contra `delivery_enabled`/`pickup_enabled`.
  - Pickup no pide dirección ni calcula distancia.
  - `platformFeeAmount = 0` en pedidos nuevos.
  - `total = subtotal + serviceAmount − discount`.
  - Mantener `serviceAmount` como envío + comisión del repartidor.
- `backend/src/services/orderService.js`:
  - Guardar snapshots con `platform_fee_rate = 0` y `platform_fee_amount = 0`.
  - Notificar al negocio en pedidos pickup y domicilio.
- `backend/src/services/platformFeeService.js`:
  - No generar cargos nuevos cuando el monto sea 0.
  - Conservar ledger y pagos históricos.

### Settings y configuración pública

- `backend/routes/businesses.js` (`GET /api/config`): devolver `commission_rate: 0`
  o dejar de exponerlo; el frontend no debe mostrar comisión.
- `backend/routes/super/settings.js`: mantener el setting por compatibilidad, pero
  con valor 0 y fuera de la UI. No borrar historial.

## 5. Frontend

### Alta y onboarding

- `frontend/src/pages/account/NewBusinessPage.jsx`:
  - Copy de “Crear tienda”, sin “solicitud” ni “revisión”.
  - Al crear, redirigir a `/admin/:id/productos` con mensaje de bienvenida y
    recordatorio de compartir la tienda.
- `frontend/src/pages/account/MyBusinessesPage.jsx`:
  - Estados `Publicada`, `Pausada`, `Despublicada`.
  - Quitar flujo de “En revisión” y “Cancelar solicitud”.
- `frontend/src/shared/BusinessCreateForm.jsx`:
  - Mantener los dos pasos actuales; el negocio nace en pickup.
  - No pedir configuración de entrega en el alta.

### Panel del negocio

- `frontend/src/pages/admin/StorePage.jsx`:
  - Reemplazar la sección de “venta directa / tienda independiente” por:
    - Toggle `Recoger en tienda` (default activo).
    - Toggle `Domicilio con Aytencargo` (default apagado).
  - Eliminar la solicitud de tienda independiente y la consulta de comisión.
  - Agregar bloque “Comparte tu tienda”:
    - URL `https://aytencargo.com/<slug>`.
    - Copiar enlace.
    - Compartir por WhatsApp.
    - QR descargable.
    - Snippet HTML de botón para su web.
    - Botón “Ver mi tienda”.
  - Mantener pausa de tienda, marca, URL, horario, imágenes y catálogo.

### Checkout

- `frontend/src/contexts/CartContext.jsx`:
  - Guardar `delivery_enabled` y `pickup_enabled` en el snapshot del negocio.
- `frontend/src/pages/CartPage.jsx`:
  - Solo exigir dirección con pin si el negocio tiene domicilio y el cliente va a pedir domicilio.
  - En pickup no abrir `AddressRequiredModal`.
- `frontend/src/pages/DeliveryStepPage.jsx`:
  - Quitar la opción “Entrega directa de la tienda”.
  - Si solo hay pickup, no pedir dirección ni repartidor.
  - Si hay ambos, mostrar “Domicilio con Aytencargo” y “Recoger en tienda”.
- `frontend/src/pages/CheckoutPage.jsx`:
  - Quitar la línea de “Comisión Aytencargo”.
  - Quitar textos y lógica del canal `store`.
  - Confirmar pickup como “pagas al recoger” y domicilio con el repartidor.

### Super admin

- `frontend/src/pages/super/SettingsPage.jsx`:
  - Quitar el campo de comisión de plataforma.
- `frontend/src/pages/super/BusinessesPage.jsx`:
  - Mantener publicación/despublicación y suspensión.
  - Mostrar canal configurado (`Pickup` / `Pickup + domicilio`).

## 6. Pruebas

### Backend

- `tests/integration/business-self-service.test.js`:
  - Alta inmediata y storefront público sin aprobación.
  - Creación de productos y pedido pickup.
  - Super admin puede despublicar.
- `tests/integration/orders.test.js`:
  - Pedido pickup sin dirección ni repartidor.
  - Pedido domicilio solo con `delivery_enabled`.
  - Total sin comisión de plataforma.
  - Repartidor recibe el 100% de `service_amount`.
- `tests/integration/store-direct-sales.test.js`:
  - Actualizar o retirar expectativas del canal `store`; conservar pruebas de pedidos históricos si aplica.
- `tests/integration/settings.test.js`:
  - Comisión en 0 y sin impacto en el total.
- `tests/unit/pricing.test.js` y pruebas frontend de pricing:
  - Ajustar expectativas de líneas de servicio/comisión.

### Frontend

- Checkout pickup-only.
- Checkout con pickup + domicilio.
- StorePage sin flujo de aprobación.
- Copiar/compartir enlace y QR.

## 7. Criterios de aceptación

- [ ] Cualquier cuenta crea su tienda y queda pública de inmediato.
- [ ] El negocio puede cargar productos y vender sin aprobación previa.
- [ ] Toda tienda nace en pickup y puede activar domicilio con Aytencargo.
- [ ] Si hay domicilio, el cliente puede elegir domicilio o pickup.
- [ ] Pickup no pide dirección, repartidor ni envío.
- [ ] El total no incluye comisión de plataforma.
- [ ] El repartidor recibe el 100% del servicio.
- [ ] El negocio recibe pedidos en su panel y por notificaciones.
- [ ] El panel del negocio tiene enlace, QR y snippet de botón para compartir.
- [ ] Los pedidos históricos con canal `store` y comisión se conservan.
- [ ] Lint, tests y build pasan.

## 8. Riesgos

1. **Sin ingreso por pedido:** al eliminar la comisión y dejar el 100% al repartidor,
   la plataforma no genera ingreso por venta. Se deberá definir una monetización
   posterior (suscripción, publicidad o margen logístico).
2. **Publicación abierta:** puede atraer tiendas falsas o de baja calidad. Mitigación:
   términos, reportes, despublicación y suspensión.
3. **Migración de pickup:** negocios existentes que no querían pickup quedan con el
   canal activo; podrán desactivarlo.
4. **Pedidos históricos:** no se recalculan montos ni comisiones.

## 9. Fuera de alcance

- Widget embebible o iframe dentro de la web del comercio.
- Dominio propio del comercio.
- API/webhooks para sistemas externos.
- Suscripciones o cobro de comisión alternativo.
- Repartidores propios del negocio.
