# Promo primera compra (envío + comisión gratis)

> **Estado:** Descartado — reemplazado por los cupones automáticos de bienvenida y lealtad
> (`docs/plans/pending/welcome-loyalty-coupons.md`). La promo oculta se retiró en favor de un cupón
> de bienvenida visible que descuenta envío + servicio.

## Contexto

Todo usuario que se registre mientras la promo esté activa recibe, en su primer
pedido **entregado**, envío gratis y comisión de servicio gratis. El cliente paga
solo el subtotal de productos. El repartidor cobra normal (envío + 50 % de la
comisión); Aytencargo absorbe el costo. El super admin controla la promo con un
toggle; al cerrarla se revoca a todos.

## Decisiones

- **Elegibilidad por registro:** `users.first_order_promo_available` se marca en
  `register()` solo si la promo está activa.
- **Toggle global:** setting `first_order_promo_enabled` (default `false`),
  editable en `/super/ajustes`. Se reevalúa al crear el pedido: cerrar la promo
  revoca a los elegibles que no han pedido.
- **Modelo de descuento unificado:** se conservan `orders.delivery_fee` y
  `orders.commission_amount` como valores de lista (para no cambiar el pago del
  repartidor) y se agrega `orders.discount_amount` + `orders.discount_kind`.
  `total = subtotal + comisión + envío − discount_amount`.
- **Sin tope de monto.**
- **Se consume al entregar:** `deliver` marca `first_order_promo_available = false`.
  Si el pedido se cancela o no se surte, el cliente conserva el beneficio.
- Un pedido activo con promo excluye a otro pedido activo del mismo usuario.
- Si hay cupón disponible, el usuario elige en el checkout (ver `coupons.md`).

## Criterios de aceptación

- [ ] El toggle aparece en `/super/ajustes` y persiste.
- [ ] Registrarse con la promo activa deja al usuario elegible.
- [ ] El primer pedido entregado condona envío + comisión (`total = subtotal`).
- [ ] El repartidor cobra el envío y su 50 % de comisión (subsidio).
- [ ] Tras entregar, el siguiente pedido no lleva descuento.
- [ ] Cancelar/no surtir conserva la promo para el siguiente pedido.
- [ ] Cerrar la promo revoca a los elegibles que no han pedido.
- [ ] `npm run lint` y las pruebas pasan.
