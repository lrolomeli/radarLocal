# Planes

Historial de decisiones y planes del proyecto. Cada cambio grande en el proyecto **debe** tener un plan documentado aquí antes de implementarse.

## Estructura

| Carpeta | Contenido |
|---|---|
| `done/` | Planes que fueron **implementados**. Deben llevar una línea `> **Estado:** Implementado — commit \`SHA\`` |
| `in_progress/` | Planes **activos** actualmente, en implementación |
| `pending/` | Planes **considerados pero no ejecutados**, y guías operacionales |
| `deprecated/` | Planes **reemplazados/descartados** — documentan un camino que no se tomó |

## Reglas

- **Todo plan debe abrirse como `pending/<feature>.md`** con contexto, decisiones y criterios de aceptación.
- Al implementarlo: agregar el/los commit(s) SHA y mover a `done/`.
- Si se decide **no** implementarlo o se reemplaza el enfoque: mover a `deprecated/` con nota de a dónde derivó la decisión.
- El README de esta carpeta y el "Índice de documentación" del `AGENTS.md` se actualizan cuando cambie la estructura.

## Planes

| Plan | Estado |
|---|---|
| `done/ecomdelivery.md` | Implementado (fases 0–12, commit `9027ddc`) |
| `done/docs-overhaul.md` | Implementado — sistema de documentación y AGENTS.md (commit `cd52913`) |
| `done/populate-scripts.md` | Implementado — scripts de operación y atajos npm (commit `15ab682`) |
| `done/mobile-drawer-nav.md` | Implementado — header global y drawer lateral (commit `1fb5a5c`) |
| `done/account-businesses.md` | Implementado — resumen de roles y página de negocios (commit `e359f4b`) |
| `done/business-categories.md` | Implementado — categoría de negocio y pills en `/negocios` (commit `17e159a`) |
| `done/home-product-stacks.md` | Implementado — sección Productos con stacks por negocio (commit `77de7ca`) |
| `done/admin-business-settings.md` | Implementado — ajustes del negocio en el panel del admin (commit `5cbc8fd`) |
| `done/address-int-num-notes.md` | Implementado — número interior y notas en direcciones (commit `cca64ee`) |
| `done/driver-role-without-zone.md` | Implementado — asignar repartidor sin zona base (commit `099283a`) |
| `done/driver-request-flow.md` | Implementado — solicitud para ser repartidor (commit `2b00a7a`) |
| `done/business-flow-alignment.md` | Implementado — comisión, envío compuesto, reputación y flujo del repartidor (commits `0f1afeb`, `3101732`, `4e98de6`, `e477e3a`) |
| `done/driver-rejection-reputation.md` | Implementado — reputación del repartidor, ganancia desglosada y rechazo con bloqueo (commit `46bbc28`) |
| `done/coverage-gate-add-to-cart.md` | Implementado — gate de cobertura por ubicación al agregar al carrito (commit `8046518`) |
| `done/brand-landing-redesign.md` | Implementado — rediseño de la landing de marca y logo alineado al tema (commit `41f62f1`) |
| `done/product-search.md` | Implementado — buscador de productos en la home (commit `9abee93`) |
| `done/image-optimization.md` | Implementado — procesamiento de imágenes con sharp y límites por tipo (commit `13d9ae9`) |
| `done/business-logo-display.md` | Implementado — `BusinessLogo`, logos sin fondo y logo en `/cuenta/negocios` (commit `24b5d33`) |
| `done/product-stock.md` | Implementado — stock por producto, descuento y reposición (commit `961cc1f`) |
| `done/active-order-tracking.md` | Implementado — seguimiento del pedido en la home (stepper de 5 pasos) y página de detalle (commit `f57945b`) |
| `done/order-driver-contact.md` | Implementado — contacto del repartidor (nombre + teléfono) y checkpoint dentro del detalle (commit `def15c8`) |
| `done/order-created-notifications.md` | Implementado — cliente por correo; admins del negocio por correo + WhatsApp (commit `eb43e13`) |
| `done/driver-available-email.md` | Implementado — correo a repartidores en zona por pedidos disponibles (commit `dc6a4ae`) |
| `done/driver-level-cap-fallback.md` | Implementado — tope de ganancia relajado si no hay repartidor de mayor nivel en la zona (commit `dc6a4ae`) |
| `done/reputation-level-curve.md` | Implementado — curva de niveles geométrica y rediseño del card de reputación (commit `dc5410c`) |
| `done/reputation-negative-points.md` | Implementado — puntos negativos, reporte de fraude, devoluciones y suspensiones (commit `afae154`) |
| `done/notification-deep-links.md` | Implementado — enlaces directos a la app en correos y WhatsApp (commit `34a98db`) |
| `done/mail-from-brevo.md` | Implementado — remitente `MAIL_FROM`/`MAIL_REPLY_TO` y envío por Brevo (commit `949a3d5`) |
| `done/commission-rate-10.md` | Implementado — comisión default 10% (env var) y `public_price` calculado al vuelo (commit `674f9b4`) |
| `done/driver-panel-batching-and-timeout.md` | Implementado — multi-orden por negocio, timeout de pedidos estancados y oficina de Aytencargo (commit `d51e06e`) |
| `done/pedidos-vivo-y-panel-repartidor.md` | Implementado — SSE multi-worker, distancias, super admin y claridad de la orden del repartidor (commit `fc06aa2`) |
| `done/super-admin-security-key.md` | Implementado — clave `SUPER_ADMIN_SECURITY_KEY` para el panel y TOTP como segundo factor del login (commit `abb322e`) |
| `pending/location-onboarding-modal.md` | Parcialmente descartado — modal de ubicación solo para acciones explícitas; sin onboarding automático |
| `pending/ios-safari-geolocation-fix.md` | En implementación — diagnóstico y ayuda de permisos de geolocalización (Fases 1-2 hechas; falta verificación manual) |
| `pending/terminos-condiciones.md` | En implementación — Términos y Condiciones, Aviso de Privacidad y aceptación en el registro |
| `done/reclamo-perfiles-negocios.md` | Implementado — consentimiento, reclamo de perfiles y QR de alta (commit `e4016b1`) |
| `pending/address-location-first.md` | En implementación — código completo; pendiente verificación manual con Places API |
| `done/pin-bloqueado-mapa.md` | Implementado — commit `d13f3b0`; pin bloqueado con “Editar pin”/“Listo” en mapas de domicilio |
| `pending/home-landing-unificado.md` | En implementación — home + landing en aytencargo.com, mapa con logos, ubicación explícita y registro/domicilio express |
| `pending/totp-all-users.md` | En implementación — TOTP opcional para todas las cuentas y reset por super admin |
| `pending/email-otp-factor.md` | En implementación — código por email opcional, elección de método y factores apagados por defecto |
| `pending/super-admin-desktop-layout.md` | En implementación — sidebar, dashboard y páginas adaptadas a desktop |
| `done/super-negocios-buscador-filtros.md` | Implementado — buscador y filtros de negocios en `/super/negocios` (commit `1f4c9cf`) |
| `pending/oficinas-multiples.md` | En implementación — CRUD de oficinas y oficina más cercana al repartidor |
| `pending/order-address-required.md` | En implementación — código y pruebas completas; pendiente verificación manual en navegador |
| `pending/logout-clear-session.md` | En implementación — limpieza de pedidos cacheados, carrito y ubicación al cerrar sesión |
| `pending/reputation-limit-cumulative.md` | En implementación — límite de reputación sobre el saldo pendiente acumulado |
| `pending/business-reputation-exempt.md` | En implementación — negocios exentos del límite autorizados por super admin |
| `pending/account-driver-reputation.md` | En implementación — reputación del cliente en Mi cuenta y pestaña de reputación del repartidor |
| `done/cambio-contrasena.md` | Implementado — cambio de contraseña con contraseña actual desde Mi cuenta y Seguridad (commit `b8aebef`) |
| `done/modo-comision-repartidor.md` | Implementado — modo `platform`/`driver_risk`, tarifa por bloques del repartidor y riesgo sobre subtotal (commit `27d6e73`) |
| `done/tienda-independiente-pickup.md` | Implementado — permiso de tienda independiente, pickup y comisión configurable al negocio (commit `27d6e73`) |
| `done/envio-estimado-espera-reasignacion.md` | Implementado — envío estimado en autoasignación, bono por espera y reoferta al declinar (commit `13b43eb`) |
| `done/lista-productos-negocio.md` | Implementado — lista enumerada de productos disponibles con botón copiar para compartir (commit `c026329`) |
| `done/product-groupings-and-variants.md` | Implementado — agrupadores y variantes/opciones de producto (commit `6b75dea`) |
| `done/drag-drop-product-image.md` | Implementado — arrastrar imagen al formulario de producto (HTML5 nativo) (commit `1e40f05`) |
| `done/super-orders-summary.md` | Implementado — listado resumido de pedidos del super admin con búsqueda, filtros, paginación y detalle (commit `57d5c45`) |
| `done/super-delete-users.md` | Implementado — eliminación definitiva de usuarios por el super admin con TOTP y protección de super admins (commit `af8a429`) |
| `pending/estructura-socio.md` | Pendiente — estructura de sociedad con un socio comercial (fases earn-in, figuras legales y KPIs) |
| `done/negocios-autoservicio.md` | Implementado — alta de negocio por cualquier usuario, solicitud inactiva y activación por super admin (commit `b6dbe06`) |
| `done/business-delivery-time.md` | Implementado — tiempo de entrega estimado por negocio (texto libre, visible al cliente) (commit `e7e2061`) |
| `done/twilio-verify-message-status.md` | Implementado — webhook de Event Streams para el estado de entrega de SMS de Twilio Verify (commit `3795a17`) |
| `done/grouping-products-m2m.md` | Implementado — agrupadores many-to-many y selector de productos (commit `e440228`) |
| `done/precio-publico-modo.md` | Implementado — modo de precio al público: inflar por producto o línea «Servicio» al final (commit `f26445d`) |
| `done/business-hours-display.md` | Implementado — horario de hoy y detalle semanal en la página del negocio (commit `c380516`) |
| `done/delivery-rates-settings.md` | Implementado — tarifas de envío (metros por peso, producto y kilo) editables por super admin (commit `ba43948`) |
| `done/reputation-limit-settings.md` | Implementado — límite inicial (nivel 0) y tope máximo de compra editables por super admin (commit `ba43948`) |
| `done/catalogo-card-carrito-horario.md` | Implementado — card único de producto (`ProductSheet`) y agregar al carrito sin bloquear por horario/rango (commit `6eb3d13`) |
| `done/catalogo-vista-grid.md` | Implementado — vista grid por defecto con toggle grid/lista persistido, botón de carrito compacto, horario junto al estado e icono `Shapes` sin categoría (commit `1f7d766`) |
| `done/admin-pausar-tienda.md` | Implementado — pausar tienda (admin, `orders_paused`) y despublicar negocio (super admin, `active`) (commit `ffce1d0`) |
| `done/limite-compra-base-sin-per-product.md` | Implementado — límite sobre productos base y eliminación del modo `per_product` (commit `6c7c51b`) |
| `deprecated/first-order-promo.md` | Descartado — promo de primera compra (reemplazada por `welcome-loyalty-coupons.md`) |
| `deprecated/order-location-verification.md` | Descartado — verificación de proximidad al pedir (reemplazada por `pending/order-address-required.md`) |
| `done/coupons.md` | Implementado — cupones de envío gratis: creación por super admin, canje en `/cupones` y aplicación en el checkout (commit `e21bfba`) |
| `done/business-carousel-and-circular-logos.md` | Implementado — carrusel de negocios, logos circulares y botón "Regístrate" (commit `cf7de89`) |
| `done/welcome-loyalty-coupons.md` | Implementado — cupones automáticos de bienvenida (envío+servicio) y lealtad (envío gratis cada N) (commit `9ac2970`) |
| `done/delivery-flat-rate-and-order-limit.md` | Implementado — envío fijo por bloques de 100 m, cargos por producto/kg fijos y límite de artículos por pedido configurable (commit `9ac2970`) |
| `done/delivery-block-config.md` | Implementado — envío por bloques configurable (tamaño del bloque y precio) desde `/super/ajustes` (commit `670b72c`) |
| `done/telegram-alerts.md` | Implementado — alertas inmediatas al operador por Telegram (canal, 10 eventos y scheduler de pendientes) (commit `3124495`) |
| `done/orden-productos-negocio.md` | Implementado — orden manual global de productos con botones subir/bajar en el panel del negocio (commit `b4ff0bc`) |
| `done/boton-volver-historial.md` | Implementado — todos los botones de volver regresan a la página anterior del historial, con fallback a `/` (commit `d30fe95`) |
| `done/super-admin-user-actions-modal.md` | Implementado — lista simple de usuarios y modal de acciones con suspensión manual (commit `e47c560`) |
| `done/negocios-formulario-unificado.md` | Implementado — formulario y lógica de alta compartidos entre super admin y autoservicio (commit `9390633`) |
| `done/catalogo-solicitud-whatsapp.md` | Implementado — aviso debajo del catálogo para pedir productos por WhatsApp, con contacto desde `VITE_SUPPORT_WHATSAPP` (commit `e8b45c9`) |
| `done/imagen-landing.md` | Implementado — imagen del repartidor en el landing para invitados, servida desde `/images/aytencargo.jpg` (commit `6ad82ed`) |
| `done/canal-directo-tiendas.md` | Implementado — canal de venta directa por tienda: envío propio, comisión 5% y pedidos fuera del pool de repartidores (commit `17ab1f8`) |
| `done/profesionalizacion-ui.md` | Implementado — accesibilidad AA, sistema visual, SEO/PWA y pulido UX (commit `3a14014`) |
| `done/menu-negocio.md` | Implementado — menú del negocio con varias imágenes ordenables, visor público y descarga por página (commits `4aa7fdd`, `e4c6a8a`) |
| `done/descarga-imagenes-admin.md` | Implementado — descarga de logo, banner, imágenes de producto y páginas del menú desde el panel del negocio (commits `4aa7fdd`, `e4c6a8a`) |
| `done/panel-admin-productos-catalogo.md` | Implementado — CSV/IA en Productos, menú en Marca, venta directa en Tienda y eliminación del catálogo global (commit `78acc0c`) |
| `done/pedidos-primero-notificaciones.md` | Implementado — Pedidos como vista principal, punto rojo y borde animado para venta directa pendiente (commit `78acc0c`) |
| `done/boton-aplicar-cambios.md` | Implementado — CTA flotante “Aplicar cambios” solo cuando hay ajustes sin guardar (commit `78acc0c`) |
| `done/super-negocios-modal.md` | Implementado — cards de negocios clickeables y modal de gestión en super admin (commit `78acc0c`) |
| `done/tienda-url-menu-tab.md` | Implementado — URL dentro de Tienda y Menú como tab propio (commit `d344370`) |
| `done/productos-reordenar-copiar-lista.md` | Implementado — reordenar y copiar lista dentro de Productos (commit `d344370`) |
| `done/tienda-marca-unificada.md` | Implementado — marca, URL, envíos y venta directa unificadas en Tienda (commit `d344370`) |
| `done/envios-en-tienda.md` | Implementado — campos de envío dentro de Tienda (commit `d344370`) |
| `done/repartidor-distancia-precio.md` | Implementado — zona, radio, precio y selección de repartidor (commit `12ce780`) |
| `done/repartidor-solicitudes-ui.md` | Implementado — tab Solicitudes, header compacto y detalle en bottom sheet (commit `12ce780`) |
| `done/repartidor-nivel-reputacion.md` | Implementado — nivel por puntos, reputación por calificaciones e insignias (commit `1e3c8f1`) |
| `done/checkout-entrega-repartidor.md` | Implementado — paso `/carrito/entrega` con modalidad/repartidor, autoasignación y checkout como resumen (commit `27d6e73`) |
| `pending/modelo-efectivo-repartidores.md` | Pendiente — validación de demanda sin cobro; el modelo de comisión fue sustituido por `comision-unificada-cumplidor.md` |
| `done/home-negocio-faltante.md` | Implementado — card en la home para pedir por WhatsApp un negocio que no aparece, si está en el rango de cobertura (commit `5e46f7f`) |
| `done/buzon-sugerencias-y-nosotros.md` | Implementado — sección de visión en la landing, página `/nosotros` y buzón de sugerencias con bandeja de solo lectura en super admin (commit `5e46f7f`) |
| `done/catalogo-sin-imagenes.md` | Implementado — ajuste por negocio para mostrar el catálogo solo con nombre y precio (commit `22b876f`) |
| `done/home-business-order.md` | Implementado — ocultar negocios del home y definir su orden manual (commit `790d5a3`) |
| `done/mantenibilidad-fase-0.md` | Implementado — guardrails de lint, tests, cobertura y deploy (commit `f9aca69`) |
| `done/buscador-negocios-productos-home.md` | Implementado — buscador de la home con negocios (nombre/descripción/categoría) y productos en una sola lista (commit `ab215de`) |
| `done/inteligencia-negocio.md` | Implementado — rentabilidad, crecimiento, ventas externas, insights y valoración para super admin (commit `87720e7`) |
| `done/comision-unificada-cumplidor.md` | Implementado — comisión de Aytencargo 5% al cumplidor, comisión de repartidores 5%, ledger por pedido entregado y suspensión por mora (commit `21a8dde`) |
| `done/deploy-smoke-check-contenedor.md` | Implementado — smoke check del deploy dentro del contenedor `backend` (`/opt/smoke`), sin depender de Node en el host (commit `6c90243`) |
| `done/order-requests.md` | Implementado — solicitudes de pedido libre para negocios sin productos, bandeja negocio/super y confirmación por WhatsApp (commit `7ea2991`) |
| `done/chat-pedidos.md` | Implementado — chat interno por pedido y solicitud con hilos, no leídos, bandejas y SSE (ver historial de git) |
| `done/tiendas-autoservicio.md` | Implementado — tiendas públicas al instante, pickup por defecto, domicilio opt-in, sin comisión de plataforma y enlace/QR para compartir (commit `06e5e4c`) |
| `pending/social-network.md` | En implementación (Fases 1-2, 4-8 y 9) — red social de negocios: reseñas, feed, descubrimiento, pines, gamificación, altas por WhatsApp e invitaciones. Pendiente migración destructiva de la Fase 3 y extras |
| `pending/mercado-precios.md` | Implementado en código (v1) — bitácora pública de compras de usuarios; sin negocios, sin barcode y sin estadísticas todavía. Pendiente verificación manual |
