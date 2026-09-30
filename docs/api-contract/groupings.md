# Agrupadores (Groupings)

Los agrupadores agrupan productos relacionados dentro de un negocio (ej. presentaciones de un mismo producto). Un producto pertenece a un solo agrupador; un agrupador puede tener muchos productos. No tienen precio, stock ni disponibilidad.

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
- **Query params:** `deleteProducts=true` para eliminar también los productos del agrupador.
- **Status codes:** `200`, `404`.
- **Success response (200):** `{ message: "Agrupador eliminado" }`.

## PUT /admin/businesses/:id/groupings/:groupId/products

- **Auth:** Sí, Bearer + admin del negocio.
- **Body:** `{ product_ids: number[] }` (reemplaza la membresía del agrupador).
- **Status codes:** `200`, `400`, `404`.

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

`GET /businesses/:slug` incluye `groupings: [{ id, name, image, product_count }]` y cada producto trae `grouping_id` y `options`.

## Variantes de producto (atributos descriptivos)

Cada producto puede definir opciones (`product_option_types` / `product_option_values`) que el cliente elige al agregar. Generan un `variant_label` descriptivo (ej. `"Talla: M · Color: Azul"`) que viaja en el carrito y en `order_products.variant_label`. No alteran precio ni stock.
