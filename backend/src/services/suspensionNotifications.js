import { dispatch, appName } from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import { customerAccountLink, driverReturnsLink, driverReputationLink } from "../../helpers/appLinks.js";

async function notifyCustomerSuspended(db, customerUid, { permanent, until, reason } = {}) {
  const { rows } = await db("SELECT first_name, email, phone FROM users WHERE uid = $1", [customerUid]);
  const customer = rows[0];
  if (!customer?.email) return [];

  const untilText =
    !permanent && until
      ? new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(
          new Date(until)
        )
      : null;
  const body = [
    `Hola ${customer.first_name || ""}.`,
    "",
    reason || "Tu cuenta recibió un reporte de pedido fraudulento.",
    permanent
      ? "Tu cuenta quedó suspendida de forma permanente. Contacta a soporte."
      : untilText
        ? `Tu cuenta quedó suspendida hasta el ${untilText}. Contacta a soporte.`
        : "Tu cuenta quedó suspendida temporalmente. Contacta a soporte.",
  ].join("\n");

  await superAlerts.notifyCustomerSuspended(db, customer, { permanent, untilText });

  return dispatch(db, {
    event: "customer_suspended",
    orderId: null,
    entries: [
      {
        channel: "email",
        recipient: customer.email,
        role: "customer",
        subject: "Tu cuenta fue suspendida",
        body,
        link: customerAccountLink(),
        linkLabel: "Ver mi cuenta",
      },
    ],
  });
}

async function notifyDriverOrderExpired(db, driverUid, order) {
  const { rows } = await db("SELECT first_name, email FROM users WHERE uid = $1", [driverUid]);
  const driver = rows[0];
  if (!driver?.email) return [];

  const body = [
    `Hola ${driver.first_name || ""}.`,
    "",
    `El pedido ${order?.order_number || ""} estuvo sin avanzar más del tiempo permitido y se liberó para otro repartidor.`,
    "Por eso perdiste 1 punto de reputación.",
    "",
    "Entrega los pedidos a tiempo para recuperar tu nivel.",
  ].join("\n");

  return dispatch(db, {
    event: "driver_order_expired",
    orderId: order?.id || null,
    entries: [
      {
        channel: "email",
        recipient: driver.email,
        role: "driver",
        subject: "Pedido liberado por inactividad",
        body,
        link: driverReputationLink(),
        linkLabel: "Ver mi reputación",
      },
    ],
  });
}

async function notifyDriverReturnFailed(db, driverUid, { orderId, blockedUntil } = {}) {
  const { rows } = await db("SELECT first_name, email FROM users WHERE uid = $1", [driverUid]);
  const driver = rows[0];
  if (!driver?.email) return [];

  const until = blockedUntil ? new Date(blockedUntil) : null;
  const dateText = until
    ? new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(until)
    : "";
  const body = [
    `Hola ${driver.first_name || ""}.`,
    "",
    `No registraste la entrega del producto en las oficinas de ${appName()} dentro del tiempo límite para el pedido ${orderId ? `#${orderId}` : ""}.`,
    "Por eso no se te pagó la entrega y perdiste 1 punto de reputación.",
    until ? `Tu cuenta quedó bloqueada para recibir pedidos hasta el ${dateText}.` : "",
    "",
    "Entrega pedidos para recuperar tu nivel.",
  ]
    .filter(Boolean)
    .join("\n");

  await superAlerts.notifyReturnFailed(db, { orderId, driverName: driver.first_name });

  return dispatch(db, {
    event: "driver_return_failed",
    orderId: orderId || null,
    entries: [
      {
        channel: "email",
        recipient: driver.email,
        role: "driver",
        subject: "No registraste la devolución en oficinas",
        body,
        link: driverReturnsLink(),
        linkLabel: "Ver devoluciones",
      },
    ],
  });
}

export { notifyCustomerSuspended, notifyDriverReturnFailed, notifyDriverOrderExpired };
export default { notifyCustomerSuspended, notifyDriverReturnFailed, notifyDriverOrderExpired };
