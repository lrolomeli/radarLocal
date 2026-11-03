# Contrato de API — Solicitudes de pedido libre

Solicitudes de texto libre que un usuario logueado envía a un negocio (con o sin catálogo).
No son pedidos: no tienen productos, precios, stock, reparto, comisión ni reputación. Se resuelven
por WhatsApp desde el número oficial **33 2892 3965**.

## Estados

| Estado | Significado |
|---|---|
| `pending` | Recibida, pendiente de atender. |
| `attended` | Atendida/confirmada por el negocio o el super admin. |
| `cancelled` | Cancelada por el negocio o el super admin. |

## Cliente

### `POST /api/order-requests`

Requiere sesión (`Authorization: Bearer <token>`) y cuenta no suspendida.

```json
{
  "business_id": 12,
  "message": "Quiero 2 kg de tortillas y un refresco"
}
```

- `message`: obligatorio, 5–1000 caracteres.
- `contact_phone`: se toma del teléfono registrado del usuario (no se envía).
- Límite: 5 solicitudes por usuario en los últimos 60 minutos.

**201**

```json
{
  "id": 1,
  "request_number": "SOL-000001",
  "status": "pending",
  "message": "Quiero 2 kg de tortillas y un refresco",
  "business_id": 12,
  "user_id": "uid_cliente",
  "created_at": "2026-11-03T18:00:00.000Z",
  "updated_at": "2026-11-03T18:00:00.000Z",
  "handled_at": null,
  "business": { "id": 12, "name": "Abarrotes", "slug": "abarrotes", "logo": null },
  "client": { "first_name": "Ana", "last_name": "Pérez", "phone": "3312345678" }
}
```

### `GET /api/order-requests/mine`

Devuelve las solicitudes del usuario, más recientes primero. No incluye `internal_note` ni
`handled_by`.

## Negocio

Requieren `Authorization` y acceso al negocio (`requireBusinessAccess`).

### `GET /api/admin/businesses/:id/order-requests?status=`

`status` opcional: `pending`, `attended`, `cancelled`. Devuelve un arreglo con `internal_note` y
`handled_by_name`.

### `GET /api/admin/businesses/:id/order-requests/pending-count`

```json
{ "count": 3 }
```

### `POST /api/admin/businesses/:id/order-requests/:requestId/status`

```json
{
  "status": "attended",
  "internal_note": "Confirmado por WhatsApp"
}
```

- `status` obligatorio: `pending`, `attended` o `cancelled`.
- `internal_note` opcional, máximo 1000 caracteres. Si se omite, conserva la nota actual.
- Al pasar a `attended`/`cancelled` se guarda `handled_by` y `handled_at`.

## Super admin

Requieren `Authorization` de super admin. Las mutaciones requieren `X-Super-Key`.

### `GET /api/_super/order-requests?status=&business_id=&q=&limit=&offset=`

- `q`: folio, mensaje, negocio, nombre o teléfono del cliente.
- `limit` 1–100 (default 20), `offset` default 0.

```json
{
  "requests": [],
  "total": 0,
  "limit": 20,
  "offset": 0,
  "has_more": false
}
```

### `GET /api/_super/order-requests/pending-count`

```json
{ "count": 5 }
```

### `POST /api/_super/order-requests/:id/status`

Mismo body que el endpoint del negocio.

## Errores

| Código | HTTP | Causa |
|---|---|---|
| `order_request_message_required` | 400 | Mensaje vacío. |
| `order_request_message_too_short` | 400 | Menos de 5 caracteres. |
| `order_request_message_too_long` | 400 | Más de 1000 caracteres. |
| `too_many_requests` | 429 | Más de 5 solicitudes por hora. |
| `business_required` | 400 | Falta `business_id`. |
| `orders_paused` | 403 | El negocio pausó pedidos. |
| `business_commission_blocked` | 403 | El negocio tiene comisión pendiente. |
| `order_request_not_found` | 404 | No existe o no pertenece al negocio. |
| `order_request_invalid_status` | 400 | Estado no permitido. |

## Eventos SSE

Se publican en los canales `super`, `business:<business_id>` y `user:<user_id>`:

- `order_request_created`: `{ request }`
- `order_request_updated`: `{ request }`

## Notificaciones

Al crear una solicitud:

- Admins del negocio: correo + WhatsApp (si están configurados).
- Super admins: WhatsApp + alerta Telegram.
- Cliente: sin WhatsApp automático; la UI le informa que recibirá respuesta desde el número
  oficial.

Los envíos se auditan en `notifications` con `event = order_request_created` y
`order_request_id`.
