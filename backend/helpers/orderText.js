export const money = (value) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

export const itemsSummary = (order) =>
  (order.items || [])
    .map((item) => `• ${item.quantity} x ${item.name} — ${money(item.subtotal)}`)
    .join("\n");

export const orderText = (order, businessName) =>
  [
    `Pedido ${order.order_number}`,
    businessName,
    `Entrega: ${
      (order.fulfillment_channel || "aytencargo") === "pickup"
        ? "recoger en tienda"
        : (order.fulfillment_channel || "aytencargo") === "store"
        ? "tienda"
        : "Aytencargo"
    }`,
    "",
    itemsSummary(order) || "• (sin productos)",
    "",
    `Productos: ${money(order.subtotal)}`,
    `Envío: ${money(order.delivery_fee)}`,
    `Total: ${money(order.total)}`,
    (order.fulfillment_channel || "aytencargo") === "pickup"
      ? "Pago: efectivo al recoger"
      : "Pago: efectivo al recibir",
  ].join("\n");

export default { money, itemsSummary, orderText };
