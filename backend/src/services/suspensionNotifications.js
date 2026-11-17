import { dispatch } from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import { customerAccountLink } from "../../helpers/appLinks.js";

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

export { notifyCustomerSuspended };
export default { notifyCustomerSuspended };
