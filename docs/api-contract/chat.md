# API: chat interno por pedido y solicitud

Chat de texto entre el cliente, el admin del negocio y el super admin. Un hilo por `order` o `order_request`.

## Acceso

- Cliente dueño del pedido/solicitud.
- Admin del negocio dueño del pedido/solicitud (`business_members.role = admin`).
- Super admin.

Cualquiera de los tres puede leer y escribir en el mismo hilo.

## Reglas

- Solo texto, 1–1000 caracteres.
- Se puede escribir mientras el pedido esté en `pending`, `accepted`, `at_store`, `on_the_way` o `arrived`; la solicitud debe estar en `pending`.
- Si está cerrado, `GET` sigue disponible y `POST` responde `409 chat_closed`.
- Los no leídos son por usuario y por hilo.

## Endpoints

### `POST /api/chat/threads`

Resuelve o crea el hilo de un pedido/solicitud.

```json
{
  "type": "order",
  "reference_id": 123
}
```

`type`: `order` | `order_request`.

Respuesta `200`:

```json
{
  "thread": {
    "id": 7,
    "type": "order",
    "reference_id": 123,
    "reference_number": "AYT-000123",
    "status": "pending",
    "is_open": true,
    "business": { "id": 4, "name": "Abarrotes", "slug": "abarrotes", "logo": null },
    "customer": { "uid": "user_123", "name": "Ana", "email": "ana@test.mx", "phone": "3312345678" },
    "updated_at": "2026-11-04T17:00:00.000Z"
  },
  "role": "customer"
}
```

Para `order_request` se crea el hilo con el mensaje original de la solicitud si aún no tiene mensajes.

### `GET /api/chat/threads/:id/messages`

```json
{
  "thread": { "id": 7, "is_open": true, "reference_number": "AYT-000123" },
  "messages": [
    {
      "id": 1,
      "thread_id": 7,
      "sender_uid": "user_123",
      "sender_role": "customer",
      "sender_name": "Ana",
      "body": "¿Tienen factura?",
      "created_at": "2026-11-04T17:01:00.000Z"
    }
  ]
}
```

### `POST /api/chat/threads/:id/messages`

```json
{ "body": "Sí, al entregar." }
```

Respuesta `201` con el mensaje creado. Errores:

- `400 chat_message_required`
- `400 chat_message_too_long`
- `403 forbidden`
- `409 chat_closed`

### `POST /api/chat/threads/:id/read`

Actualiza `last_read_at` del usuario para el hilo.

```json
{ "ok": true }
```

### `GET /api/chat/inbox`

Parámetros opcionales:

- `scope=client`: solo hilos del cliente autenticado.
- `scope=business` + `business_id`: hilos de ese negocio (requiere admin o super admin).
- Sin parámetros: el super admin ve todos; un usuario normal ve sus hilos como cliente.

Respuesta `200`: arreglo de hilos.

```json
[
  {
    "id": 7,
    "type": "order",
    "reference_id": 123,
    "reference_number": "AYT-000123",
    "status": "pending",
    "is_open": true,
    "business": { "id": 4, "name": "Abarrotes", "slug": "abarrotes", "logo": null },
    "customer": { "uid": "user_123", "name": "Ana", "email": "ana@test.mx", "phone": "3312345678" },
    "unread_count": 2,
    "last_message": {
      "body": "Sí, al entregar.",
      "sender_role": "business",
      "created_at": "2026-11-04T17:02:00.000Z"
    },
    "updated_at": "2026-11-04T17:02:00.000Z"
  }
]
```

### `GET /api/chat/unread`

Mismos parámetros que `inbox`.

```json
{
  "total": 3,
  "orders": { "123": 2 },
  "order_requests": { "45": 1 }
}
```

## SSE

Canal existente `GET /api/events`. Al enviar un mensaje se publica:

```json
{
  "event": "chat_message",
  "data": {
    "thread": {
      "id": 7,
      "type": "order",
      "reference_id": 123,
      "business_id": 4,
      "customer_id": "user_123"
    },
    "message": { "id": 2, "sender_role": "business", "body": "Sí, al entregar." }
  }
}
```

Canales: `super`, `business:{business_id}` y `user:{customer_id}`.
