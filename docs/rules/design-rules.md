# Reglas de Diseño UI

Tokens, principios y reglas de UI para todo el frontend. Referencia de tokens reales: `frontend/src/index.css` (secciones `:root` y `@theme`).

## Stack

React 19 + Vite 6 + Tailwind CSS 4 + React Router 7 + TanStack Query 5. Los tokens `ate-*` se definen en `index.css` vía `@theme` y generan utilidades a partir de custom properties (`--color-ate-*`, `--text-ate-*`, `--radius-ate-*`, `--spacing-ate-*`, `--shadow-ate-*`, `--font-ate-*`).

## Principios

1. Nunca uses colores hardcodeados — siempre clases `ate-*` (ej. `bg-ate-bg-card`, `text-ate-text-primary`).
2. No inventes espaciados — usa la escala de tokens.
3. Flat design: sin gradientes, sombras decorativas ni blur.
4. Sentence case siempre.
5. **Mobile-first**: cliente, admin de negocio y repartidor siguen limitados a `max-width: 480px` centrado, una columna. La única excepción desktop es el panel `/super` (ver “Panel super admin (desktop)”).
6. Accesibilidad: targets táctiles de al menos 44px (helper `.ue-touch-target`), labels accesibles y soporte de `prefers-reduced-motion`.
7. **Elementos fijos inferiores**: toda barra anclada con `fixed bottom-0` y todo botón flotante con `fixed bottom-*` debe reservar el área segura del sistema con `env(safe-area-inset-bottom)` (helper `.ue-safe-bottom` para barras, base configurable con `--ue-safe-bottom-base`; en flotantes, `bottom-[calc(<base>+env(safe-area-inset-bottom,0px))]`). El contenedor de la página suma el mismo `env(safe-area-inset-bottom)` a su padding inferior para que el último contenido no quede tapado. Los CTA con texto blanco usan `bg-ate-ink` (contraste AA), no `bg-ate-black`.

## Paleta

| Token | Valor | Uso |
|---|---|---|
| `bg-ate-bg-page` | `#f5f0eb` | Fondo de página |
| `bg-ate-bg-card` | `#fffcf8` | Cards y modals |
| `bg-ate-bg-input` | `#fffcf8` | Inputs |
| `bg-ate-bg-badge` | `#ede8e2` | Botones secundarios/badges |
| `bg-ate-black` | `#6b5b4a` | Acentos y estados seleccionados |
| `bg-ate-ink` | `#5f5142` | Fondo de CTA y hero (texto blanco, AA) |
| `bg-ate-white` | `#ffffff` | Blanco |
| `bg-ate-green` | `#2e7d32` | Éxito, abierto, disponible (texto blanco 5.13:1) |
| `bg-ate-amber` | `#a35400` | Avisos, estrellas y descuentos (texto 4.85:1 sobre página) |
| `bg-ate-amber-bg` | `#fff8e6` | Fondo de aviso |
| `bg-ate-red` | `#c62828` | Errores, alertas (texto 4.97:1 sobre página) |
| `bg-ate-overlay` | `rgba(26,26,26,.45)` | Backdrop de modales/drawer |
| `bg-ate-info` | `#2f6fed` | Pin de ubicación del usuario en mapas |
| `bg-ate-tier-bronze` | `#8a4b25` | Insignia Bronce (niveles 12–29) |
| `bg-ate-tier-silver` | `#4f5d68` | Insignia Plata (niveles 30–59) |
| `bg-ate-tier-gold` | `#8a5a00` | Insignia Oro (niveles 60–99) |
| `bg-ate-tier-platinum` | `#0f6b75` | Insignia Platino (niveles 100–149) |
| `bg-ate-tier-legend` | `#4b2e83` | Insignia Leyenda (nivel 150) |
| `text-ate-text-primary` | `#6b5b4a` | Texto principal (5.76:1 sobre página) |
| `text-ate-text-secondary` | `#5c5c5c` | Subtextos (>5:1) |
| `text-ate-text-hint` | `#6b6b6b` | Placeholders y ayudas (4.71:1) |
| `text-ate-text-link` | `#5f5142` | Links, acento |
| `text-ate-text-savings` | `#a35400` | Descuentos/amber (4.85:1) |
| `text-ate-white` | `#ffffff` | Texto sobre CTA |
| `border-ate-border` | `#e0dbd5` | Bordes y divisores |
| `border-ate-border-strong` | `#8b7b6a` | Borde seleccionado (3.61:1, suficiente para UI) |
| `border-ate-border-muted` | `#d0d0d0` | Bordes suaves |

Regla de contraste: todo texto normal debe llegar a **4.5:1**; texto grande e iconos de UI a **3:1**. Los pares clave ya cumplen: blanco sobre `ate-ink` 7.66:1, blanco sobre `ate-black` 6.52:1, blanco sobre `ate-green` 5.13:1.

También existen `--brand`, `--brand-light`, `--brand-dark` y `--text-primary` en `:root`, usados por el brand dinámico.

## Tipografía

Fuente base: **Inter** (`--font-ue`), cargada desde Google Fonts en `index.html` con `preconnect` y `display=swap`; fallback a la fuente del sistema. Fuentes de marca: `--font-ate-display` (serif) para el home, `--font-ate-brand` (Inter).

Íconos (lucide-react): usa la escala de `utils/icons.js` (`ICON`): `xs` 12, `sm` 14, `md` 16, `lg` 18, `xl` 20, `xxl` 24, `hero` 28, `display` 32. No introduzcas tamaños sueltos fuera de esa escala.

Escala: `text-ate-3xs` (11px), `text-ate-2xs` (12px), `text-ate-xs` (13px), `text-ate-sm` (15px), `text-ate-base` (16px), `text-ate-md` (17px), `text-ate-lg` (20px), `text-ate-xl` (24px), `text-ate-2xl` (28px), `text-ate-3xl` (32px), `text-ate-4xl` (40px). Pesos disponibles: 400, 500, 600 y 700.

## Catálogo con/sin imágenes

- `businesses.catalog_images_enabled` controla los cards del catálogo público (default `true`). Se ajusta desde la sección **Catálogo** de la tab Tienda y se auto-guarda.
- **Sin imágenes**: grid de 2 columnas sin bloque de foto; nombre en `font-ate-display` (`text-ate-base`) con `line-clamp-2`, precio/unidad y botón circular de carrito. Los encabezados de categoría usan `font-ate-display text-ate-md` con divisor inferior `border-ate-border`.
- **Nunca** se muestran placeholders de imagen ("sin foto", "sin imagen", "—"): si un producto no tiene imagen, el card/lista queda solo con nombre y precio (y el botón de agregar donde aplique). Aplica tanto al modo sin imágenes del negocio como a productos individuales sin foto en catálogo, home, buscador, agrupadores, carrito, detalle y panel de admin.
- La hoja de detalle del producto, los agrupadores y las páginas de menú conservan sus imágenes.
- En la home, los negocios sin imágenes y los productos sin foto no entran a los stacks de **Productos**; el negocio sigue visible en directorio, mapa y “Cerca de ti”. El buscador sí los muestra, sin recuadro de imagen.

## Solicitudes de pedido libre

- **Página del negocio:** la card `CatalogRequestNotice` ("¿Qué vas a llevar?") incluye un textarea
  para usuarios logueados (máx. 1000 caracteres, contador y botón **Enviar solicitud**). Los
  invitados ven el aviso para iniciar sesión. El CTA **Pedir por WhatsApp** vive fuera de la card,
  centrado y arriba de ella, después del catálogo. El texto explica que el costo y la entrega se
  confirman por WhatsApp.
- **Confirmación:** `OrderRequestConfirmationModal` informa el folio y que la respuesta llegará por
  WhatsApp desde el número oficial **33 2892 3965**. Acciones: **Ver mis solicitudes** y
  **Seguir explorando**.
- **Cliente:** “Mis pedidos” agrega la tab **Solicitudes** con `OrderRequestCard` (folio, negocio,
  mensaje, estado y fecha).
- **Negocio:** la tab **Solicitudes** muestra un punto rojo mientras haya pendientes. Cada tarjeta
  incluye mensaje, cliente/teléfono, enlace de WhatsApp, nota interna y acciones
  **Atendida / Cancelar / Reabrir**.
- **Super admin:** la tab **Solicitudes** (móvil y sidebar) lista todas las solicitudes con
  buscador, filtros por estado/negocio y paginación. Mismas acciones que el negocio.
- **Estados visuales:** Pendiente (`ate-amber-bg`/`ate-amber`), Atendida (`ate-green`), Cancelada
  (`ate-bg-badge`/`ate-text-secondary`). No usar colores fuera de la paleta.

## Bordes, radii y sombras

| Clase | Valor | Uso |
|---|---|---|
| `rounded-ate-sm` | 6px | Inputs, botones compactos |
| `rounded-ate-md` | 10px | Modals, chips |
| `rounded-ate-lg` | 12px | Cards |
| `rounded-ate-pill` | 50px | CTA y botones primarios |
| `rounded-ate-full` | 9999px | Avatares, iconos circulares |
| `shadow-ate-card` | `0 1px 4px rgba(0,0,0,.08)` | Cards |
| `shadow-ate-modal` | `0 4px 24px rgba(0,0,0,.15)` | Modals |

Espaciado: escala `--spacing-ate-*` (`xs` 4px … `3xl` 32px). Divisores con `border-b border-ate-border`, nunca `<hr>`.

## Animaciones

Definidas en `index.css`: `.animate-fade-slide-up`, `.animate-skeleton-pulse` (skeletons), `.animate-drawer-in` y `.animate-spotlight-in` + `.animate-backdrop-in` (buscador estilo Spotlight). Se desactivan bajo `prefers-reduced-motion`.

## Estados de carga y vacío

- Loading: `ui/Skeleton.jsx` con `animate-skeleton-pulse`. No uses `animate-pulse` suelto.
- Vacío: `ui/EmptyState.jsx` (icono + título + descripción + acción opcional). No dejes un `<p>` suelto como único estado vacío de una página.
- Error: `ui/ErrorState.jsx` con reintento opcional.
- Los mapas usan `MAP_STYLES` y `MAP_COLORS` en `MapSection.jsx`/`BusinessMap.jsx`, alineados a la paleta. Abierto = verde círculo; cerrado = gris circular con opacidad reducida; seleccionado = más grande y al frente. Los pines con logo no llevan badge ni borde: solo el logo recortado en círculo.

## Modales y sheets

- Todo modal o bottom sheet usa `ui/Dialog.jsx` (o `ui/Sheet.jsx`, su atajo) y **no** recrea el backdrop, el `role="dialog"` ni la animación.
- `hooks/useModalA11y.js` resuelve `Escape`, focus trap, scroll lock con pila de modales, foco inicial y retorno de foco. No dupliques listeners de `Escape` ni cambios de `document.body.style.overflow`.
- `label` es obligatorio para nombrar el diálogo (`aria-label`). Usa `initialFocusRef` cuando el primer campo deba recibir el foco (ej. TOTP).
- Variantes: `center` (confirmaciones), `sheet` (bottom sheet) y `spotlight` (buscador). El backdrop es siempre `bg-ate-overlay`.
- Los CTAs con texto blanco usan `bg-ate-ink`; las confirmaciones destructivas usan `bg-ate-red`.

## Formularios de página

- Los formularios de ajustes de página completa usan `ui/ApplyChangesBar.jsx`: un CTA flotante **Aplicar cambios** que solo aparece cuando el formulario difiere de los valores cargados. Al revertir los cambios o guardar correctamente desaparece; si el guardado falla permanece visible.
- El CTA respeta `env(safe-area-inset-bottom)` en móvil y se coloca abajo a la derecha en escritorio.
- Los formularios dentro de modales conservan su botón interno; el CTA flotante no aplica ahí. El bottom-sheet de producto (`ProductForm`) usa una barra sticky interna **Aplicar cambios / Cancelar**: en edición aparece solo al modificar y en creación siempre; Cancelar revierte los valores en edición y cierra en creación.
- Los campos que se auto-guardan (logo, banner, menú, pausa de tienda) no cuentan como cambios pendientes.

## Routing y guards

- `App.jsx` renderiza un solo árbol: `/` es el home + landing y el resto de rutas es la app. Las páginas se cargan con `lazy`. La app vive en `radar.aytencargo.com`; `aytencargo.com` y `delivery.aytencargo.com` redirigen ahí.
- Guards en `src/components/`:
  - `PrivateRoute`: exige sesión.
  - `RoleRoute` con `allow="superadmin" | "admin" | "driver"`: valida `isSuperAdmin`, `businessRoles.length > 0` o `isDriver` desde `useAuth()`.
  - `GuestRoute`: para vistas de invitado (`/auth/login`, `/auth/register`); si ya hay sesión redirige a `from` (`state.from` o `?next=`) o `/`. Los alias en español `/ingresar` y `/registro` redirigen con `replace` a las rutas canónicas.
- Layouts anidados con `Outlet`: `/admin` (AdminLayout), `/super` (SuperLayout), `/repartidor` (DriverLayout).

## Navegación

- Las vistas cliente viven bajo `components/layout/ClientLayout.jsx` (`AppHeader` + `Outlet`). Las páginas NO renderizan su propio header ni botones de atrás: el atrás y el título se resuelven por ruta en `ClientLayout`.
- Todos los botones de volver (header, paneles, auth y enlaces inline "Volver") usan `useBack(fallback)` (`hooks/useBack.js`): regresan a la página anterior del historial y, si no hay historial previo (link directo, recarga o pestaña nueva), navegan al fallback contextual. Fallbacks: `/cuenta/negocios` en el panel admin, `/super/negocios` en el layout y alta de negocio del super admin, `/super/ordenes` en el detalle de pedido super y `/` en el resto. Las tabs internas de AdminLayout, SuperLayout y DriverLayout usan `replace`, de modo que cambiar de tab no agrega historial y “volver” sale del panel al origen.
- El header tiene logo o botón atrás a la izquierda, las acciones de la página a la derecha (vía `HeaderAction`, que hace portal al slot) y el botón **hamburguesa** que abre `AppDrawer`.
- `AppDrawer` se desliza **desde la derecha**; cierra con backdrop, `Esc` y al navegar, y bloquea el scroll. Contiene la navegación esencial por rol (Navegación, Cuenta, Paneles, Sesión, Soporte).
- En el drawer, "Cuenta" es Mis pedidos, Cupones (`/cupones`) y Mi cuenta (Mis direcciones se llega desde Mi cuenta), y el ítem de negocios es genérico `Mis negocios (N)` → `/cuenta/negocios` (nunca enlaza a un negocio puntual ni a `/admin`). El ítem **siempre** se muestra a usuarios logueados, aunque N sea 0; desde ahí se crea el primer negocio.
- El **carrito** vive en el drawer con badge (`itemsCount`), no en el header.
- El drawer incluye **Nosotros** (`/nosotros`) en Navegación para todos los usuarios; el footer de la landing también enlaza ahí.
- Los paneles `AdminLayout` y `DriverLayout` conservan su header/tabs, añaden la hamburguesa para abrir el mismo drawer y un botón de volver (atrás). `SuperLayout` usa el header/tabs móvil por debajo de `lg` y un sidebar fijo en desktop.
- El panel del negocio (`/admin/:businessId`) abre en **Pedidos** (`/admin/:businessId/pedidos`, vista principal) y tiene las tabs Pedidos, Productos, Menú, Tienda, Horarios y Ubicación, agrupadas en páginas de 3 con flechas izquierda/derecha (sin scroll horizontal; las flechas solo aparecen si hay páginas en esa dirección y se muestran como icono sin borde): el admin edita los datos de su negocio y la URL (slug) validando que no esté ocupada. La ruta antigua `/admin/:businessId/ordenes` redirige a Pedidos conservando `?order=`. La tab **Pedidos** muestra un punto rojo mientras haya pedidos `pending` de venta directa (`fulfillment_channel=store`) y esos pedidos tienen borde con `animate-breathe-border`; si Pedidos no está en la página visible del carrusel, el punto aparece en la flecha izquierda. La tab **Productos** concentra el catálogo, categorías, agrupadores, importar/exportar CSV, importar con IA, reordenar y copiar lista; tocar una tarjeta abre el formulario completo del producto (sin edición rápida ni botón lápiz). El modo **Reordenar** cambia temporalmente a una columna con flechas por tarjeta, persiste `display_order` (el mismo orden de la tienda pública) y se cierra con “Listo”. **Copiar lista** copia todos los productos disponibles y no agotados. El alta de producto se hace con el botón primario `+` al inicio de la fila del buscador; no hay CTA flotante inferior. Las antiguas tabs Lista, Orden e Importar se eliminaron; `/admin/:businessId/lista`, `/orden` e `/importar` redirigen a Productos. La tab **Tienda** tiene el toggle "Tienda activa" (`orders_paused`): al pausarla, la tienda **sigue visible** como "Cerrado" pero no acepta add-to-cart ni pedidos; si el negocio está despublicado (`active=false`) muestra el estado de publicación y deshabilita el toggle. La sección **Catálogo** de la misma tab activa o desactiva las imágenes del catálogo público (`catalog_images_enabled`, auto-guardado al tocar). La misma tab concentra **Marca** (logo, banner, nombre, descripción y categoría), la **URL de la tienda** (slug con validación), el **tiempo estimado de entrega de Aytencargo** y la configuración de **Venta directa de la tienda** (toggle, monto fijo o bloques, rango y tiempo propios), compartiendo un único CTA **Aplicar cambios**; logo y banner se auto-guardan al subirse. Las rutas antiguas `/admin/:businessId/marca` y `/envios` redirigen a Tienda. La tab **Menú** gestiona las páginas del menú: subida múltiple (hasta 20), miniaturas, flechas para ordenar, descarga y eliminación con confirmación. El super admin **crea** negocios (nombre, slug, descripción, categoría), **publica/despublica** (`active`) y asigna desde Usuarios; el catálogo global de plantillas se eliminó.
- **Autoservicio de negocios**: cualquier usuario logueado puede abrir `/cuenta/negocios` (aunque no tenga negocios) y tocar `Crear negocio`. El alta es de **dos pasos** y solo recaba nombre, URL/slug y categoría (paso 1) y domicilio completo con pin en el mapa (paso 2); los cuatro datos son obligatorios. Descripción, marca, horario y envíos se configuran después desde el panel. Al enviar se crea un negocio inactivo, el usuario queda como admin y la solicitud aparece en `/super/negocios?view=pending`. Solo puede existir una solicitud pendiente por cuenta. Mientras está inactivo, `MyBusinessesPage` muestra `En revisión`/`Borrador`; el panel del admin muestra un banner con el estado y, si aplica, `Solicitar activación`. Al publicar, el negocio aparece en la plataforma y el admin recibe correo.
- Vistas de auth (`/auth/*`, `/verify-email/:token`) quedan fuera de `ClientLayout`: sin header ni drawer.
- Las páginas legales (`/terminos`, `/aviso-de-privacidad`) son públicas y también quedan fuera de `ClientLayout`; usan `AuthShell` y renderizan `content/legal/terms.js` y `content/legal/privacy.js`. El registro (`RegisterPage`) muestra el aviso "Al crear tu cuenta aceptas los Términos y Condiciones y el Aviso de Privacidad" con links que abren en nueva pestaña, y envía `terms_accepted: true` al backend.
- Soporte por WhatsApp vía `VITE_SUPPORT_WHATSAPP` (`supportLink()` en `config.js`); si está vacío, la sección no se muestra.
- "Mi cuenta" no enumera negocios: muestra chips de rol con conteo. No incluye accesos a Mis pedidos, Mis negocios ni al panel super admin (ya están en el drawer), ni botón "Pedir a domicilio". La lista completa de negocios (con buscador) vive en `/cuenta/negocios` y se abre desde el drawer ("Mis negocios (N)").
- La home abre con `HomeHero` (marca para invitados, saludo para logueados) y un buscador de negocios y productos (`ProductSearchModal`): al tocarlo se abre un modal con input (debounce) y una sola lista con los negocios primero (logo, nombre, categoría, estado y distancia; coincidencia por nombre, descripción o categoría, insensible a mayúsculas y acentos; tocar navega a `/{slug}` y cierra el modal) y después los productos de distintos negocios (tocar agrega 1 al carrito y abre el negocio). Con ubicación ordena por cercanía; sin ubicación busca en todos. Si una de las dos búsquedas falla, se muestra lo que sí respondió.
- Debajo va `NearbyBusinesses`: previsualización del mapa con pines de logos (`BusinessMap` con `logoPins` y `preview`), tarjeta del negocio seleccionado y carrusel horizontal “Cerca de ti” con banner, logo, estado y distancia. Muestra solo negocios visibles en el home (`home_hidden = false`) y respeta el **orden manual absoluto** (`home_position`), aunque un negocio cerrado quede arriba de uno abierto. El mapa se centra en la ubicación efectiva (o la default, Estadio Jalisco) y encuadra 500 m a la redonda, mientras el carrusel conserva todos los negocios visibles del home. La tarjeta del negocio seleccionado es `SelectedBusinessCard`: logo circular, padding amplio, sombra suave y CTA pastilla “Ver negocio”. En el encabezado va “Ver mapa completo” (`/mapa`) y debajo del mapa “Ver todos los negocios” (`/negocios`, `DirectoryPage`); ambos son botones secundarios tipo pastilla con borde (`rounded-ate-pill border border-ate-border`).
- Debajo de los negocios, la home muestra "Productos": hasta 6 pilas (una por negocio, en el mismo orden manual del home y excluyendo ocultos) de hasta 5 productos (destacados primero) más una tarjeta "Ver más" que enlaza al negocio. Tocar un producto agrega 1 al carrito (`useAddProductToCart`) y navega al negocio.
- La **página del negocio** (`BusinessPage`) muestra en su fila de datos un **chip compacto de horario de hoy** junto al tag Abierto/Cerrado, con solo la hora (`09:00 – 18:00`, o "Cerrado" si ese día no tiene) y un chevron; al tocar, la semana completa (Lunes → Domingo, marcando el día actual con "Hoy") se despliega en un **card full-width debajo de la fila**. No se muestra el conteo "N productos". Si el negocio tiene páginas de menú (`menu_images`), entre los datos del negocio y los avisos se muestra un **card con la primera página como vista previa**, barra inferior "Ver menú" y contador de páginas; al tocarlo se abre `BusinessMenuModal` (bottom sheet) con todas las páginas en orden y descarga individual por página. Si el negocio no tiene horario configurado (`hours.enabled=false`) no se muestra el chip. El día actual se calcula en el cliente con el `timezone` del negocio. El catálogo se muestra en **grid de 2 columnas** (imagen `aspect-square` protagonista, `ProductCard`), sin selector de vista. Los cards de producto tienen un **único botón de icono** (`ShoppingCartPlus`) **esquinado abajo a la derecha** del card, circular (`rounded-ate-full`), con fondo crema (`bg-ate-bg-card`), borde oscuro (`border-ate-ink`) e icono café (`text-ate-ink`), con `aria-label="Agregar al carrito"`; abre el `ProductSheet` estándar (cantidad, variantes y nota) para todos los productos, con o sin variantes; los agotados quedan deshabilitados con opacidad. Los productos sin categoría se agrupan en una sección **sin título**, marcada con el icono `Shapes` (con `aria-label="Sin categoría"`); su pill de filtro es solo icono, con el mismo `aria-label`. Debajo del catálogo (y también con catálogo vacío) se muestra `CatalogRequestNotice`: "¿Qué vas a llevar?" con el texto de que se puede solicitar cualquier producto, que pronto se agregarán más productos al catálogo y que si ya sabe qué pedir escriba por WhatsApp ("envíanos un WhatsApp", enlace inline). El CTA "Pedir por WhatsApp" (`catalogRequestLink()` en `config.js`, mismo `VITE_SUPPORT_WHATSAPP`; el mensaje precargado incluye el nombre del negocio) vive arriba de la card, centrado, después del catálogo. Dentro de la card se muestra siempre la nota «Al confirmar tu pedido se agrega el costo del servicio al total.» en `text-ate-2xs text-ate-text-hint`. Si la variable está vacía, el aviso se muestra sin enlaces ni CTA. Cuando el negocio no tiene productos no se muestra ningún card de "sin productos": solo queda este aviso.
- **Descarga de imágenes del panel**: el admin puede descargar el logo, el banner, la imagen de cada producto y cada página del menú ya subidos. Los botones solo aparecen si existe imagen, no alteran la imagen ni abren el selector de archivos. Todo usa `downloadImage` (`fetch` → blob → `<a download>`) con nombres legibles (`<slug>-logo`, `<slug>-banner`, `<slug>-<producto>-<id>`, `<slug>-menu-<n>`).
- **Tienda pausada (`orders_paused`)**: el admin del negocio pausa su tienda (p. ej. vacaciones) desde la tab Tienda. Sigue visible en directorio, mapa, buscador y su página, mostrándose como "Cerrado" (`is_open = hours.open && !orders_paused`); en la página aparece el aviso "Pronto estaremos de vuelta" y se bloquea el **add-to-cart** (botón deshabilitado y guard en `useAddProductToCart`, home/página). El backend rechaza `quote`/`create` con `orders_paused`. No aplica al negocio despublicado por super admin (`active=false`), que desaparece y da 404.
- **Consentimiento del negocio**: el bloque de estado va al final de la página del negocio, después de `CatalogRequestNotice` ("¿Qué vas a llevar?"). Muestra "Comercio aliado · información autorizada por el negocio" si está `approved`, "Reclamo en revisión" si está `pending` y "Perfil del negocio" con icono `Info` neutro y CTA "Reclamar perfil" si está `unverified`. No usar el término "no verificado". Con sesión, el CTA abre una confirmación sin campos (datos de la cuenta y enlaces legales) y envía al tocar **Enviar solicitud**; el éxito informa que Aytencargo contactará por WhatsApp. Sin sesión, abre el formulario. En `/super/reclamos` los reclamos con `user_id` muestran el chip "Cuenta registrada" y los datos de la cuenta.
- **Cobertura, horario y pedido**: se puede **agregar al carrito en cualquier momento** (página del negocio, home y buscador). Al agregar, si el negocio está cerrado se muestra un toast informativo ("puedes agregar productos, pero no ordenar hasta que abra"). Si la tienda está **pausada** el add-to-cart se bloquea (no solo se avisa). La **ubicación no se pide al agregar**: se resuelve al confirmar el pedido con la dirección registrada y su pin en el mapa (sin GPS de proximidad). La creación de la orden queda bloqueada fuera de horario: `quote`/`create` (`validateAndPrice`) rechazan con `outside_hours` y el checkout deshabilita "Confirmar pedido"; la distancia ya no bloquea pedidos de Aytencargo. El home pide ubicación solo con el botón explícito “Ver negocios cerca de mí”.
- **Modal de ubicación**: `LocationPromptModal` (bottom-sheet, montado por `LocationProvider`) ofrece 3 opciones: **usar mi ubicación** (GPS, llamada directa en el tap — requisito de iOS Safari), **elegir un punto en el mapa** (reusa `MapSection` con pin central) o **usar la ubicación por defecto** (`DEFAULT_LOCATION` en `config.js`, Estadio Jalisco). El punto del mapa y el default se usan como ubicación de referencia igual que GPS. Al elegir se persiste en `localStorage` (`ecd_location`, con `source`: `gps`/`map`/`default`).
- **Permiso de ubicación bloqueado**: si el GPS falla con `code 1` (PERMISSION_DENIED, p. ej. ubicación apagada a nivel sistema en iOS/Android), el modal y los avisos de `denied` en `/mapa` y `/negocios` muestran `GeoPermissionHelp`: pasos de Ajustes según `detectGeoPlatform()` (`ios`/`android`/`other`) en `utils/geoHelp.js`. La app no puede activar el permiso por código; el mapa y el default siguen como alternativas. Con `code 2/3` se conserva el mensaje genérico. Diagnóstico opcional con `?geoDebug=1` (`LocationContext`) y `getLastError()`.
- **Onboarding de ubicación**: al abrir el home no se muestra ningún modal. `LocationPromptModal` se abre con acciones explícitas desde el home (“Ver negocios cerca de mí”) y `/negocios`, y **automáticamente al entrar a `/mapa` si no hay ubicación efectiva** (dirección activa o `ecd_location`). En `/mapa` no hay botones manuales de ubicación: el modal es la única vía, se abre una vez por entrada a la ruta y cancelar permite ver todos los comercios sin reabrirlo. La precedencia de ubicación de browsing sigue siendo **dirección activa de la cuenta > `localStorage` > ninguna** (`useEffectiveLocation`); el botón del home permite fijar una ubicación de browsing que gana sobre la dirección mientras se navega.
- **Vista `/mapa`**: el mapa ocupa todo el alto disponible bajo el header (`calc(100dvh - 3.5rem)`) y todo el ancho, sin card de conteo debajo. Al entrar encuadra 500 m alrededor de la ubicación efectiva (o la default) y permite alejar/desplazar manualmente. El aviso de permiso denegado queda arriba y la tarjeta del negocio seleccionado (mismo `SelectedBusinessCard` del home) se superpone en la parte inferior del mapa; sin selección se muestra el aviso de mapa vacío.
- El home muestra el mapa y los negocios sin ubicación (Guadalajara por defecto), en el orden manual del super admin. La ubicación solo se usa para calcular distancias y centrar el mapa; no reordena el carrusel. `/negocios` muestra todos los negocios activos.
- La **dirección de entrega** en checkout y en "Modificar pedido" se elige con `AddressPickerModal` (bottom-sheet): un card resumen muestra la dirección seleccionada (o "Agregar dirección de entrega") y abre el selector; ahí se elige una existente (un toque selecciona y cierra) o se agrega una nueva vía `AddressWizard`. Al guardar una nueva se invalida `["addresses"]` y se selecciona automáticamente.
- **Domicilio requerido para pedir**: no hay verificación GPS de proximidad ni modal de "No estás en tu dirección". Solo se exige una dirección registrada con pin en el mapa (`address_without_location` sigue vigente). La tienda muestra un aviso clickeable cuando falta cuenta o dirección con pin; el carrito y el checkout muestran `AddressRequiredModal` con dos acciones: **usar mi ubicación actual** (GPS directo en el tap → `AddressWizard` en paso 2) o **escribir mi dirección**. Con GPS y calle/número completos, “Guardar dirección” evita pasar por el mapa.
- La home muestra la sección **"Tus pedidos en curso"** (solo con sesión) justo debajo del saludo y antes del buscador, con un `OrderTrackingCard` compacto por pedido activo (`pending`, `accepted`, `at_store`, `on_the_way`, `arrived`): stepper de 5 pasos (**Realizado · Aceptado · En la tienda · En camino · En la puerta**) con breathing en el borde del card mientras el pedido está en curso y avance a medio camino en el conector entre el paso alcanzado y el siguiente, nota del estado y código de entrega pequeño arriba a la derecha. No muestra al repartidor. Todo el card es un link a `/mis-ordenes/:id` (detalle). Se refresca en vivo con `useOrderEvents` (invalida `["orders","mine"]` y `["orders","detail"]`). Los pedidos `delivered`, `cancelled` y `unfulfilled` no se muestran.
- La página de detalle de pedido `/mis-ordenes/:id` (`OrderDetailPage`, bajo `PrivateRoute`) usa `OrderCard` con `showProgress`: el **checkpoint** (`OrderProgress`, stepper + nota) se inserta dentro del card, debajo del bloque del código de entrega. No hay card de seguimiento aparte. Permite Modificar/Cancelar si el pedido está `pending`.
- **Mis pedidos** usa tabs `En curso` (default: `pending`, `accepted`, `at_store`, `on_the_way`, `arrived`) y `Finalizados` (`delivered`, `unfulfilled`, `cancelled`). Los cancelados ya no se mezclan con los activos. Las acciones Modificar/Cancelar solo aparecen en pedidos `pending`; la lista se refresca por SSE y con polling de respaldo.
- **Password toggle:** login y registro usan `PasswordField` (Eye/EyeOff) con `aria-label`/`aria-pressed`; el botón no envía el formulario.
- **Super admin — negocios:** `/super/negocios` muestra cards compactas; toda la card abre `BusinessActionsModal` y solo el nombre/logo enlazan a la página pública si el negocio está activo. La card nunca excede el ancho disponible: el nombre del negocio se trunca con elipsis y los chips de estado se envuelven dentro del card. Incluye buscador (nombre, slug, solicitante y dirección) con debounce, pills de estado (Todos, Activos, Inactivos, Solicitudes (N), Pausados) y selects de categoría y tipo (venta directa, pickup, sin límite de reputación, tienda independiente); `?view=pending` conserva la vista de solicitudes. Los filtros se aplican en el cliente sobre la lista ya cargada. El botón **Ordenar home** abre un modo con la lista completa en el orden manual y flechas arriba/abajo; los negocios ocultos conservan su posición. El modal concentra usuarios asignados (listar/asignar/quitar), publicar/despublicar, pausar/reanudar pedidos (`orders_paused`), exención de reputación, ocultar/mostrar en el home (`home_hidden`), acceso al panel del negocio (`/admin/:id/pedidos`), ver página y eliminar con confirmación. Las card no muestran acciones inline; solo chips de estado, resumen, solicitante y chevron. El botón flotante `Nuevo negocio` se mantiene por encima de las cards (`z-40`) y el listado reserva espacio inferior para que el último card no quede tapado.
- **Super admin — sugerencias:** `/super/sugerencias` es una bandeja de solo lectura con buscador. Muestra nombre (o “Anónimo”), contacto (correo/teléfono si aplica), mensaje y fecha; si la sugerencia viene de una cuenta lo indica. No hay acciones de edición ni borrado.
- **Super admin — usuarios:** la tab `/super/usuarios` es una lista de cards compactos con nombre, teléfono, correo y chips resumidos: si es super admin solo muestra `Super admin`; si administra uno o más negocios muestra un único chip `Admin` (sin listar negocios); si es repartidor, `Repartidor activo/inactivo`. Se conservan los estados `Solicita ser repartidor` y `Suspendido`; no se muestra el chip `Cliente`. El modal de detalle conserva los chips completos (con cada negocio). Toda la card es clickeable y abre el `UserActionsModal` (bottom-sheet), que concentra asignar/quitar negocio, hacer/activar repartidor, cambiar nivel, descartar solicitud, WhatsApp, bloquear/desbloquear la cuenta y eliminar. Las acciones privilegiadas piden TOTP.
- **Super admin — órdenes:** la tab inicial es `Activas` (sin filtro de zona). El listado usa filas compactas tipo tabla (pedido/estado, negocio · cliente, total y fecha) con búsqueda server-side (#pedido, cliente, teléfono, negocio o repartidor), filtros de estado/negocio/rango de fechas y paginación “Cargar más” (20). Al tocar una fila se abre `/super/ordenes/:id`, que usa `SuperOrderCard` con cliente (nombre, teléfono, email, reputación y domicilio con Mapa), repartidor (nombre, contacto, nivel y estado), comercio con Mapa, productos, totales y acciones.
- **Panel del repartidor:** abre en **Solicitudes** (`/repartidor/solicitudes`); `/repartidor/disponibles` redirige ahí. Las tabs están paginadas de 3 en 3: **Solicitudes, Mi entrega, Devoluciones** y **Historial, Ubicación, Precio de envío**. El header muestra solo la estrella con el número de nivel y un botón circular `Power` verde/rojo para encender o apagar la disponibilidad, sin etiquetas. `DriverLayout` muestra una burbuja roja con el número de solicitudes pendientes y otra con las entregas activas. El toggle de disponibilidad también aparece dentro de Solicitudes.
- **Solicitudes del repartidor:** `RequestsPage` solo muestra pedidos con `requested_driver_id = uid` (el cliente lo eligió). Cada tarjeta incluye cuenta regresiva de la oferta, negocio, distancias, ruta total, ganancia estimada, total a cobrar y botones **Aceptar** / **Declinar**. Al aceptar, navega a `/repartidor/activo?order=<id>`. Los pedidos sin asignar no aparecen ni se notifican a repartidores; quedan para el super admin.
- **Precio de envío del repartidor:** vive en `/repartidor/precio-envio`. Configura metros por bloque, precio por bloque y comisión sobre el subtotal (defaults 250 m / $5 / 5%), con vista previa de envío para 250 m, 1 km y 5 km. **Ubicación** solo gestiona mapa y radio de cobertura.
- **Calificación del repartidor:** el cliente califica desde el detalle de un pedido `delivered` con 1–5 estrellas y comentario opcional. El promedio se muestra en checkout y detalle. Las estrellas ajustan los puntos de nivel de esa entrega; la reputación visible es el promedio independiente. Nivel y reputación no bloquean solicitudes.
- **Detalle de entrega del repartidor:** `ActivePage` muestra tarjetas compactas por pedido (`DriverDeliverySummaryCard`) agrupadas por negocio. Al tocar una se abre `DriverDeliverySheet` (bottom sheet) con `DriverOrderCard`: comercio y domicilio con `Mapa`, contacto del cliente, productos, subtotal, total a cobrar y ganancia. Las acciones (`Llegué a la tienda`, `Estoy en camino`, `Estoy afuera`, código de entrega, reportar fraude y rechazar) viven dentro del sheet. Al entregar, `DeliveryEarningsModal` muestra el desglose envío base + riesgo + comisión (esta última solo en modo plataforma).
- El **repartidor** se muestra (nombre + teléfono con `tel:` y WhatsApp) en "Mis pedidos" y en el detalle mientras el pedido está en curso; el backend solo envía `driver_phone` en `GET /orders/mine` y `GET /orders/:id` con el pedido activo (`accepted`, `at_store`, `on_the_way`, `arrived`).

## Panel super admin (desktop)

- Excepción exclusiva de `/super`: desde `lg` (1024px), `body[data-super-layout="true"]` pasa a `max-width: none`. `SuperLayout` pone y limpia ese atributo al montar/desmontar.
- Shell: sidebar fijo de 256px (`lg:pl-64` en el contenido) con grupos Operación, Catálogo y Sistema; topbar con título, “Nuevo negocio” y acceso a Ajustes.
- `/super` abre un dashboard con KPIs, pedidos activos, negocios por publicar, solicitudes de repartidor, usuarios recientes, accesos rápidos y estado del segundo factor. El sidebar incluye Oficinas para gestionar las sedes de devolución y el grupo **Inteligencia** con Rentabilidad y Ventas externas.
- Páginas internas: Órdenes como tabla ancha; Negocios/Usuarios/Cupones/Unidades en grids; Ajustes y Seguridad en dos columnas. **Inteligencia** usa tabs (Resumen, Crecimiento, Operación, Negocios, Valor) con KPIs, tablas y una gráfica SVG/CSS sin dependencias nuevas; **Ventas externas** usa tabla ancha, resumen, filtros y modales de alta/CSV.
- Por debajo de `lg` se conserva el header/tabs y el ancho móvil actual.
- El dashboard usa `GET /_super/dashboard` y se refresca con SSE + polling de 30s.

## Estado y datos

- **Auth**: `AuthContext` (token + usuario + roles).
- **Reset de sesión**: al cerrar sesión (o en auto-logout por 401) `AuthContext.clearSession()` limpia token, `queryClient.clear()` (pedidos cacheados incluidos) y llama a `resetSession()` (`services/session.js`), que borra `ecd_cart`/`ecd_location` y emite `ecd:session-reset`; `CartContext` y `LocationContext` lo escuchan y reinician su estado en memoria. La home solo muestra "Tus pedidos en curso" con `isLoggedIn`.
- **Ubicación**: `LocationContext` (`ecd_location` en localStorage, con `source`) y `useEffectiveLocation` (dirección activa de la cuenta > localStorage). El `LocationPromptModal` vive en el provider.
- **Envío estimado en autoasignación**: si el cliente elige autoasignación y no hay repartidor, el checkout muestra el envío estimado (no «Por asignar») y avisa que se ajustará al aceptar. La confirmación indica que el pedido quedó registrado y se está buscando repartidor. Las solicitudes del repartidor muestran «+X pts por espera».
- **Comisión en el checkout**: el resumen muestra **Productos**, **Servicio** (envío + comisión del repartidor en una sola línea) y **Comisión Aytencargo** (oculta si la tasa es 0%). La confirmación, «Mis pedidos» y el detalle del super admin aplican la misma regla.
- **Tienda independiente y pickup**: en `/admin/:id/tienda` el negocio ve el estado de su solicitud, puede solicitar permiso y, cuando está aprobado, activar entrega propia y pickup. Muestra el saldo pendiente de la comisión de Aytencargo y su vencimiento. Si está suspendido, las opciones quedan bloqueadas. En el paso de entrega aparece «Recoger en tienda»; al elegirla se ocultan dirección y repartidor y el checkout no muestra envío. En el panel del negocio, pickup avanza `Aceptar → Entregado`. El super admin gestiona aprobación, suspensión y pagos desde el modal del negocio.
- **Venta directa por tienda**: si `business.direct_sales_enabled`, el checkout muestra un selector «¿Cómo quieres recibir tu pedido?» con **Entrega Aytencargo** y **Entrega directa de la tienda**. Al cambiar de canal se re-cotiza (la `queryKey` incluye el canal); el resumen etiqueta el servicio como «(Aytencargo)» o «(tienda)» y el pago dice «al repartidor» o «a la tienda». Los pedidos de tienda no muestran código de entrega ni repartidor. El negocio configura el canal en `/admin/:id/tienda` (toggle, monto fijo o bloques, rango y tiempo propios) y gestiona `pending → accepted → on_the_way → delivered` desde la tab **Pedidos**; los pedidos Aytencargo siguen solo lectura para el negocio. El super admin ve el badge «Venta directa» en `/super/negocios` y edita la comisión de Aytencargo en `/super/ajustes`.
- **Cupones**: el cliente canjea códigos en `/cupones` (accesible desde el drawer y Mi cuenta) y ve sus créditos de envío gratis (disponibles/usados, con negocio y expiración). En el **checkout** aparece una sección "Descuento" (radios) cuando aplican: la **promo primera compra** (envío y servicio gratis), cada **cupón** de envío gratis del negocio y "Sin descuento"; al elegir se re-cotiza y el resumen muestra "Descuento −$X". Cuando el costo efectivo del envío queda en cero (tarifa 0 o cubierto por cupón), el cliente ve **"Envío GRATIS"** en checkout, confirmación y "Mis pedidos"; el descuento restante se muestra sin contar dos veces el envío. Admin/super y repartidor siguen viendo el monto real. El super admin administra los cupones en la tab **Cupones** (`/super/cupones`) y activa la promo en `/super/ajustes`.
- **Carrito**: `CartContext` persistido en localStorage, un negocio por pedido. La vista del carrito (`CartPage`) muestra solo el **subtotal** (precio base de los productos); el desglose de **servicio** y **envío** se muestra únicamente en el checkout.
- **Límite de compra**: es un tope sobre el **saldo pendiente** (pedidos activos sin pagar + el subtotal actual). El carrito calcula el saldo desde `["orders","mine"]` (estados activos) y bloquea si `saldo + subtotal > límite`; el `ReputationLimitModal` muestra las estrellas del nivel, el mensaje para subir de nivel y el **límite actual** (sin desglose). El backend revalida en el `quote`/`create` (`reputation_limit`). Los negocios con `reputation_exempt` (autorizados por super admin) no bloquean: el carrito muestra "Este negocio no tiene límite de compra" y la página del negocio el badge "Sin límite de reputación".
- **Reputación (UI)**: en **Mi cuenta** la tarjeta muestra el nivel actual, una barra de progreso con `puntos / siguiente nivel pts` (relleno `bg-ate-amber` sobre `bg-ate-bg-badge`) y el límite de compra; incluye el texto "Cada nivel aumenta tu saldo límite para tus compras". No usa estrellas. Si `negative_points > 0` agrega una **barra roja a ancho completo** (sin proporción) con el conteo y la consecuencia (suspendido hasta {fecha} / permanente / reporte expirado). El componente compartido `ui/ReputationStars` se conserva para el `ReputationLimitModal` (carrito). En el **panel del repartidor**, la tab **Historial** muestra el **nivel actual** con insignia y una barra de progreso con los **puntos que faltan para el siguiente nivel**; no muestra el total de niveles ni la ganancia máxima. Debajo muestra la **reputación** (promedio de calificaciones 1–5 y cantidad); sin calificaciones se muestra “Nuevo”. El detalle de un pedido entregado permite calificar al repartidor con estrellas y comentario opcional.
- **Fraude (repartidor)**: en `ActivePage`, con el pedido en `arrived`, el botón "Reportar pedido fraudulento" abre `components/driver/FraudReportModal` (contacto WhatsApp, descripción obligatoria y hasta 5 capturas). La pestaña **Devoluciones** (`/repartidor/devoluciones`) lista las tareas `pending_return` con el campo del código que se entrega en oficinas. Las **oficinas de Aytencargo** (administradas en `/super/oficinas`) se muestran en el modal y en Devoluciones; el repartidor ve la más cercana a su base y puede abrir las demás.
- **Multi-orden (repartidor)**: `ActivePage` agrupa las entregas activas **por negocio**; por cada grupo con pedidos `accepted` hay un único botón "Llegué a la tienda" que llama a `POST /driver/orders/at-store-batch` y avanza todo el lote. Cada pedido conserva sus propios pasos `on_the_way → arrived → delivered`. `RequestsPage` deshabilita aceptar solicitudes de otro negocio cuando ya hay un lote activo y muestra el cupo (`activas / driver_max_active_orders`).
- **Datos remotos**: TanStack Query. Las llamadas pasan por `services/apiClient.js` (`apiFetch` con token Bearer). Eventos en vivo vía `useOrderEvents` (SSE).
- **Toasts**: `ToastContext`.

## Marca

- El bloque logo + nombre usa `components/layout/Logo.jsx`: imagen `/images/fillogo.svg` en color de marca (`#8b7b6a`), sin caja de fondo. Se usa en header, auth, home y drawer; también es el favicon.
- El **logo de un negocio** se renderiza siempre con `ui/BusinessLogo.jsx` (nunca `<img>`/`<Store>` sueltos). Con logo muestra la imagen `object-contain`; sin logo muestra `Store`. En la **home** (carrusel cercano y fallback del mapa) el logo va en un **contenedor circular** (`rounded-ate-full`) con fondo `bg-ate-bg-card` y borde `border-ate-border` (estilo avatar), usando `fallbackBg={false}` para no duplicar fondo. En el resto de contextos los contenedores no deben llevar `bg-*` propio: el fondo solo lo aporta el fallback (`bg-ate-bg-badge`).
- El nombre viene de `APP_NAME` / `BRAND_NAME` (`VITE_APP_NAME` / `VITE_BRAND_NAME`), default **"Aytencargo"**. No escribir el nombre a mano en componentes.

## Home + landing

- Vive en `pages/HomePage.jsx` y fusiona el home de la app con el contenido de marca. Se apoya en `components/home/` (`HomeHero`, `NearbyBusinesses`, `BrandSteps`, `BusinessCTA`) y en `components/brand/` (`BrandImage`, `BrandPillars`, `BrandPromise`, `BrandFooter`).
- Orden: hero (marca para invitados o saludo para logueados; para invitados incluye `BrandImage` al final), pedidos en curso si existen, buscador, mapa (con botón circular de ubicación superpuesto arriba a la derecha), carrusel “Cerca de ti”, productos y textos de marca. Si hay pedidos activos, el saludo oculta el subtítulo “¿Qué se te antoja hoy?”.
- Para invitados, después de `BrandSteps` va `BrandVision`: explica que Aytencargo es un emprendimiento que comienza, la visión de ingresos justos para negocios y repartidores y el “delivery del futuro”, con CTA que abre el buzón (`SuggestionModal`) y enlace a `/nosotros`.
- `/nosotros` es una página pública bajo `ClientLayout` con origen, visión, quiénes somos, principios y el buzón de sugerencias. Se enlaza desde `BrandVision`, el drawer y `BrandFooter`. El encabezado y los metadatos se resuelven en `ClientLayout` (`title: "Nosotros"`).
- El buzón usa `SuggestionButton` (abre `SuggestionModal`, variante `sheet`): mensaje obligatorio de hasta 2000 caracteres, nombre y contacto opcionales. Cualquier persona puede enviar; con sesión se vinculan nombre/correo/teléfono como prellenado y la sugerencia queda asociada a la cuenta.
- `BusinessCTA` (solo invitados, antes del footer) invita a los dueños de negocios: “¿Tienes un negocio? Publícate y vende sin costo en {BRAND_NAME}.” El CTA “Crea tu cuenta y comienza tu solicitud” va a `/auth/register` con `from=/cuenta/negocios/nuevo` para que tras registrarse caiga en la creación del negocio; incluye enlace secundario “Inicia sesión”. Card `bg-ate-ink` con texto blanco y botón `bg-ate-white text-ate-ink`.
- `BrandImage` muestra `/images/aytencargo.jpg` a ancho completo en card `rounded-ate-lg` con borde `ate-border`, solo para invitados, al final del hero. No lleva padding propio para no duplicar el del hero. El `alt` incluye el nombre de la marca y describe al repartidor en bicicleta.
- La home muestra una sola vez por sesión (`sessionStorage`, clave `ecd_late_night_store_modal`) el modal `LateNightStoreModal` para invitados y logueados. Usa la variante `full` de `Dialog` (panel anclado arriba, 8px de margen en todos los lados, casi todo el ancho y alto de la pantalla), con encabezado compacto (negocio + cerrar), título en `font-ate-display text-ate-3xl`, texto en `text-ate-base`, banner del negocio enlazado al centro y las acciones al fondo. El título, el texto, el CTA y el negocio enlazado se configuran en `/super/ajustes`; el CTA navega a `/{slug}`. No se muestra si el toggle está apagado o el negocio enlazado no existe/está inactivo. Se cierra con la X, el backdrop o **Ahora no**.
- La ubicación **solo** se pide con el botón circular superpuesto en el mapa, arriba a la derecha (`aria-label`/`title` “Ver negocios cerca de mí”, abre `LocationPromptModal`). Nunca se solicita automáticamente. Si hay dirección activa o `ecd_location`, se usa sin preguntar; el botón cambia a “Cambiar ubicación” y el mapa encuadra esa ubicación.
- El mapa es una previsualización compacta (`BusinessMap` con `logoPins` y `preview`), con pines circulares de logos, punto del usuario y tarjeta del negocio seleccionado. Tanto el home como `/mapa` usan `focusRadiusKm={MAP_FOCUS_RADIUS_KM}` (500 m) alrededor de la ubicación efectiva (default si no hay una); el zoom se calcula con el tamaño real del contenedor para que el lado menor cubra el diámetro del radio. Sin API key se muestra un grid de logos. Los pines abiertos/cerrados se distinguen por color y opacidad; los que tienen logo se muestran solo como logo circular, sin badge ni borde cuadrado, con tamaños de 54 px (abierto), 48 px (cerrado) y 64 px (seleccionado).
- El carrusel “Cerca de ti” muestra solo negocios visibles en el home y respeta el orden manual absoluto; cada tarjeta enlaza al negocio.
- Justo debajo de “Cerca de ti” (y antes de Productos) va `BusinessRequestNotice`: card con “¿No encuentras el negocio del que quieres ordenar?” y el texto de que si está dentro del rango de cobertura se lo llevan. El CTA “Escríbenos por WhatsApp” reusa `businessRequestLink()`/`VITE_SUPPORT_WHATSAPP` y solo aparece si la variable está configurada. Se muestra a invitados y logueados.
- Los productos usan `ProductStack` y `useAddProductToCart`; el carrito persiste en el mismo dominio.
- Sobre fondo claro: titulares en `text-ate-text-primary`, cuerpo en `text-ate-text-secondary` y CTAs en `bg-ate-ink text-white` (AA). No usar ámbar como fondo con texto oscuro.
- La distancia de entrega de Aytencargo no se configura por negocio: el repartidor definirá su rango y precio en una fase posterior. La venta directa conserva su rango propio.
- No usar la palabra "barrio": usar "vecindario".

## SEO, metadatos y PWA

- Toda ruta usa `usePageMeta({ title, description, image })`; el título se compone como `{título} · {BRAND_NAME}`. `ClientLayout` cubre las rutas de cliente, los layouts cubren admin/super/repartidor y `BusinessPage` publica nombre, descripción y banner del negocio.
- `index.html` define description, Open Graph y Twitter Card por defecto; `usePageMeta` las actualiza por ruta y mantiene `canonical`.
- PWA: `public/manifest.webmanifest` + iconos en `public/icons/` (`192`, `512`, maskable y apple-touch). No hay service worker; la app no se cachea offline, solo se muestra `OfflineBanner`.
- `robots.txt` permite el catálogo público y bloquea paneles/rutas privadas. No hay `sitemap.xml` por decisión explícita.
- 404: ruta `*` renderiza `NotFoundPage`; un error de render lo captura `ErrorBoundary`.
- Las páginas se cargan con `lazy`; el fallback de `Suspense` es un skeleton del shell.

## Chat interno

- **Hilos:** uno por pedido y uno por solicitud de texto. El cliente, el admin del negocio y el super admin comparten el mismo hilo.
- **Entradas:** `ChatButton` (icono `MessageSquare` + etiqueta + badge de no leídos) en tarjetas/detalle de pedidos y en tarjetas de solicitudes. Añadir un botón de chat no elimina el de WhatsApp.
- **Modal:** `ChatThreadModal` usa `Dialog variant="full"`; encabezado con folio, negocio, cliente y estado; lista de burbujas con scroll y campo de texto fijo al fondo. Propias a la derecha (`bg-ate-ink text-white`), ajenas a la izquierda (`bg-ate-bg-card border-ate-border`), con etiqueta “Cliente”, “Negocio” o “Aytencargo”.
- **Texto:** solo texto, máximo 1000 caracteres. Enter envía; Shift+Enter hace salto de línea.
- **Cerrado:** si el pedido/solicitud ya no está activo, el historial sigue visible y el campo de texto se reemplaza por el aviso “Este chat está cerrado…”. El backend rechaza mensajes nuevos con `chat_closed`.
- **Bandejas:** `/mensajes` (cliente), `/admin/:businessId/mensajes` (negocio) y `/super/mensajes` (super admin). Muestran hilo, folio, último mensaje, fecha, estado cerrado y contador de no leídos.
- **Badges:** el total de no leídos aparece en el drawer (cliente), la tab Mensajes (negocio) y el sidebar/tabs (super admin). Cada tarjeta usa su contador específico.
- **SSE:** los mensajes nuevos actualizan el hilo, la bandeja y los badges sin recargar.

## Lo que NO debes hacer

- ❌ No `shadow-lg`, `shadow-xl`, gradientes ni blur (`backdrop-blur` incluido).
- ❌ No overlays crudos (`bg-black/40`, `bg-black/45`): usar `bg-ate-overlay`.
- ❌ No colores fuera de la paleta `ate-*` ni hardcodeados.
- ❌ No diseñar desktop ni layouts multi-columna fuera de `/super`.
- ❌ No usar `<hr>` para divisores.
- ❌ No introducir componentes fuera del sistema `ate-*` (usar `src/ui/` y `src/components/ui.jsx`).
