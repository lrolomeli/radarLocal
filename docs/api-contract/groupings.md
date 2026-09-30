# Agrupadores (Groupings)

Los agrupadores agrupan productos relacionados dentro de un negocio (ej. presentaciones de un mismo producto). La relación es **many-to-many** vía la tabla `grouping_products`: un producto puede pertenecer a varios agrupadores y un agrupador puede tener muchos productos. No tienen precio, stock ni disponibilidad.

## GET /admin/businesses/:id/groupings

- **Auth:** Sí, Bearer + admin del negocio.
- **Status codes:** `200`.
- **Success response (200):** array de `Grouping` con `product_count`.

## GET /admin/businesses/:id/groupings/:groupId

- **Auth:** Sí, Bearer + admin del negocio.
- **Status codes:** `200`, `404`.
- **Success response (200):** `{ ...Grouping, products: Product[], product_ids: number[] }`.

## POST /admin/businesses/:id/groupings

- **Auth:** Sí, Bearer + admin del negocio.
- **Headers:** `multipart/form-data` si incluye imagen.
- **Body:** `{ name: string, image?: File }`.
- **Status codes:** `201`, `400`, `404`.
- **Success response (201):** objeto `Grouping`.

## PUT /admin/businesses/:id/groupings/:groupId

- **Auth:** Sí, Bearer + admin del negocio.
- **Body:** `{ name?: string, image?: File }`.
- **Status codes:** `200`, `400`, `404`.

## DELETE /admin/businesses/:id/groupings/:groupId

- **Auth:** Sí, Bearer + admin del negocio.
- **Status codes:** `200`, `404`.
- **Success response (200):** `{ message: "Agrupador eliminado" }`.
- **Nota:** al eliminar el agrupador se eliminan sus membresías (cascade); los productos no se borran.

## PUT /admin/businesses/:id/groupings/:groupId/products

- **Auth:** Sí, Bearer + admin del negocio.
- **Body:** `{ product_ids: number[] }` (reemplaza la membresía del agrupador).
- **Status codes:** `200`, `400`, `404`.
- **Nota:** se ignoran los ids de productos de otro negocio; un producto puede pertenecer simultáneamente a otros agrupadores.

## Types

```
Grouping {
  id: number
  business_id: number
  name: string
  image: string | null
  product_count: number
  created_at: string
  updated_at: string
}
```

## Storefront

`GET /businesses/:slug` incluye `groupings: [{ id, name, image, product_count }]` y cada producto trae `grouping_ids: number[]` (puede estar en varios) y `options`.

En el storefront, si el agrupador no tiene `image` se usa la imagen de uno de sus productos (si alguno tiene); si ninguno tiene, queda sin imagen. Los productos agrupados también se listan individualmente: los agrupadores son una forma adicional de acceder a ellos.

## Variantes de producto (atributos descriptivos)

Cada producto puede definir opciones (`product_option_types` / `product_option_values`) que el cliente elige al agregar. Generan un `variant_label` descriptivo (ej. `"Talla: M · Color: Azul"`) que viaja en el carrito y en `order_products.variant_label`. No alteran precio ni stock.
