import { itemsSummary, money } from "../../helpers/orderText.js";
import { driverAvailableLink } from "../../helpers/appLinks.js";
import { dispatch, appName } from "./notificationService.js";

async function notifyDriverRequested(db, order, driver) {
  if (!driver?.email) return [];
  return dispatch(db, {
    event: "order_available",
    orderId: order.id,
    entries: [
      {
        channel: "email",
        recipient: driver.email,
        role: "driver",
        subject: `El cliente te eligió · ${order.order_number}`,
        body: [
          `Hola ${driver.first_name || ""}.`,
          "",
          `El cliente te eligió para entregar el pedido ${order.order_number} de ${order.business_name}.`,
          "",
          itemsSummary(order) || "• (sin productos)",
          "",
          `Total del pedido: ${money(order.total)}`,
          "",
          `Entra a ${appName()} para aceptarlo.`,
        ].join("\n"),
        link: driverAvailableLink(),
        linkLabel: "Ver pedidos disponibles",
      },
    ],
  });
}

export { notifyDriverRequested };
export default { notifyDriverRequested };
