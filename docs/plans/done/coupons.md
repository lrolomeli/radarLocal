# Cupones de envío gratis

> **Estado:** Implementado — commit `e21bfba`
>
> **Extensión:** los cupones de sistema (bienvenida y lealtad, con `system_kind`/`covers_service`) y su
> otorgamiento automático se agregaron en `docs/plans/pending/welcome-loyalty-coupons.md`.

## Contexto

El super admin crea cupones (código manual) que los usuarios canjean en una
página dedicada (`/cupones`). El canje guarda un **crédito de envío gratis** en la
cuenta; el usuario elige cuál aplicar al confirmar un pedido.

## Decisiones

- **Modelo de crédito:** canjear crea `coupon_redemptions` con `status = available`.
  El crédito queda ligado a la cuenta y se aplica en el checkout.
- **Atributos:** `code` (único, uppercase), `description`, `business_id` (nullable =
  global), `active`, `expires_at` (nullable).
- **Códigos manuales** (sin generación automática ni lote).
- **Un canje por usuario por cupón** (`UNIQUE (coupon_id, user_id)`).
- **Varios créditos acumulables, uno por pedido.**
- **Business-specific:** si el cupón tiene negocio, el crédito solo aplica a ese
  negocio; los globales aplican a cualquiera.
- **Condona solo el envío** (`discount_amount = delivery_fee`). No toca la comisión.
- **Ciclo de vida:** al crear el pedido el crédito pasa a `used` ligado al pedido;
  si el pedido se cancela o no se surte, vuelve a `available`.
- **Interacción con la promo:** si ambas aplican, el usuario elige en el checkout
  (control mutuamente excluyente).

## Ubicación en la UI

- Cliente: `/cupones` (PrivateRoute), accesible desde el drawer y Mi cuenta.
- Super admin: `/super/cupones` (tab nueva) para el CRUD.

## Criterios de aceptación

- [ ] El super admin crea/edita/desactiva/elimina cupones (código manual, negocio
      opcional, expiración, activo).
- [ ] El usuario canjea un código válido y ve su crédito en `/cupones`.
- [ ] Códigos inexistentes/inactivos/expirados/ya canjeados se rechazan.
- [ ] En el checkout el usuario elige entre promo, cupones o ninguno.
- [ ] Un cupón de negocio específico solo aplica a ese negocio.
- [ ] Un pedido cancelado/no surtido devuelve el crédito.
- [ ] `npm run lint` y las pruebas pasan.
