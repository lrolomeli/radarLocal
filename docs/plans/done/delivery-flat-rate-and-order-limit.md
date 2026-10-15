# Plan: envío por bloques de 100 m y límite de artículos por pedido

> **Estado:** Implementado — commit `9ac2970` (repo `ecomdelivery`).

## 1. Contexto

El envío era compuesto y configurable por super admin:

```
distanceFee = ceil(distancia_m / delivery_meters_per_peso)          // default 25 → $1 / 25 m
productFee  = Σ (unit_key === 'kg' ? delivery_peso_per_kg : delivery_peso_per_product) × cantidad
```

Se quiere:

1. Cambiar el **modelo de cobro por distancia** a un tarifa fija por bloques de 100 m: `ceil(distancia_m / 100) × 5` (0–100 m = $5, 101–200 m = $10, …).
2. Fijar en código las tarifas por producto ($1) y por kilo ($2); dejar de exponerlas/editar.
3. Agregar un **límite configurable** de artículos por pedido (Σ de cantidades), default **10**, editable por el super admin y aplicado en backend + frontend.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Modelo de distancia | `ceil(distancia_m / 100) × 5`, constante en `helpers/delivery.js` |
| D2 | Cargo por producto/kilo | Fijo en código ($1 / $2); se elimina de la config |
| D3 | Configurabilidad | Las tarifas de envío dejan de ser configurables; se quitan de `/api/config` y de `/super/ajustes` |
| D4 | Límite | `order_max_items` (Σ cantidades), default 10, editable por el super admin |
| D5 | Ubicación del límite en UI | Sección **Envío** de `/super/ajustes` |
| D6 | Enforcement | Backend autoritativo (`validateAndPrice`), frontend como UX (cart + editores) |
| D7 | Migración | Sí: borra los 3 settings de tarifas y agrega `order_max_items` |
| D8 | Tests existentes | El seed de tests usa `order_max_items='1000'` para no romper pedidos con hasta 30 artículos |

## 3. Cambios

### Backend
- `helpers/delivery.js`: constantes `DELIVERY_BLOCK_METERS=100`, `DELIVERY_BLOCK_PRICE=5`, `PESO_PER_PRODUCT=1`, `PESO_PER_KG=2`; quita el parámetro `config`.
- `src/services/orderService.js`: `validateAndPrice` calcula `itemsCount` y lanza `too_many_items` si supera `getOrderMaxItems`; llama `computeDeliveryFee(distanceKm, priced)`.
- `src/repositories/settingsRepository.js`: quita defaults y `getDeliveryConfig`; agrega `order_max_items` y `getOrderMaxItems`.
- `routes/businesses.js` (`GET /config`): quita campos de envío; agrega `order_max_items`.
- `routes/super/settings.js`: quita el objeto `delivery`; agrega `order_max_items` en `GET` y `PUT` (entero 1–1000).
- Migraciones: `delivery-flat-rate.sql` (borra settings de tarifas), `order-max-items.sql` (agrega el setting) y alta en `db/setup.js`.

### Frontend
- `contexts/CartContext.jsx`: lee `["config"]`, expone `maxItems`/`itemsCount`, `addItem` devuelve `max_items` al exceder y `setQuantity` respeta el tope.
- `pages/BusinessPage.jsx`: toast al exceder; pasa el límite restante a `ProductSheet`.
- `components/cart/CartItemRow.jsx` y `pages/CartPage.jsx`: tope por línea y aviso al alcanzar N.
- `pages/super/SettingsPage.jsx`: sección **Envío** solo con "Máximo de artículos por pedido".
- `utils/messages.js`: `MAX_ITEMS_MESSAGE`.
- `services/orderService.js`: elimina el `computeDeliveryFee` muerto.

### Docs
- `docs/rules/backend-rules.md`, `docs/file-inventory.md`, `README.md`, `docs/plans/README.md`.

## 4. Criterios de aceptación

- [ ] Envío por distancia = `ceil(distancia_m / 100) × 5`; producto $1; kilo $2.
- [ ] `delivery_*` ya no aparecen en `/api/config` ni en `/super/ajustes`.
- [ ] `order_max_items` editable por el super admin y expuesto en `/api/config`.
- [ ] Crear/quote/modificar pedido con más de N artículos devuelve 400 `too_many_items`.
- [ ] El carrito bloquea agregar/cambiar cantidades por encima de N con aviso.
- [ ] `npm run lint` y `./scripts/run-all-tests.sh unit` pasan.

## 5. Commits

- `9ac2970` — `feat(envio): tarifa fija por bloques de 100 m y límite de artículos por pedido`.
