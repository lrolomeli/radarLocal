import { itemsSummary, money } from "../../helpers/orderText.js";
import { driverAvailableLink, driverReputationLink } from "../../helpers/appLinks.js";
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


async function notifyDriverBlocked(db, driverUid, { blockedUntil, order } = {}) {
  const { rows } = await db(
    "SELECT first_name, email, phone FROM users WHERE uid = $1",
    [driverUid]
  );
  const driver = rows[0];
  if (!driver?.email) return [];

  const until = blockedUntil ? new Date(blockedUntil) : null;
  const dateText = until
    ? new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(until)
    : "";
  const body = [
    `Hola ${driver.first_name || ""}.`,
    "",
    `Rechazaste el pedido ${order?.order_number || ""} estando en nivel 0.`,
    `Por eso tu cuenta quedó bloqueada para recibir pedidos hasta el ${dateText}.`,
    "",
    "Recuerda: cada entrega suma 1 punto y cada rechazo resta 1 punto. Entrega pedidos para recuperar tu nivel.",
  ].join("\n");

  return dispatch(db, {
    event: "driver_blocked",
    orderId: order?.id || null,
    entries: [
      {
        channel: "email",
        recipient: driver.email,
        role: "driver",
        subject: "Bloqueo temporal por rechazar un pedido",
        body,
        link: driverReputationLink(),
        linkLabel: "Ver mi reputación",
      },
    ],
  });
}

export { notifyDriverRequested, notifyDriverBlocked };
export default { notifyDriverRequested, notifyDriverBlocked };
