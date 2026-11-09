import { dispatch, money } from "./notificationService.js";
import {
  superOrdersLink,
  superDriverRequestsLink,
  superCustomerLink,
  superBusinessesLink,
  superBusinessRequestsLink,
  superBusinessClaimsLink,
  superOrderRequestLink,
} from "../../helpers/appLinks.js";
import { superTelegramEntries } from "../../helpers/telegram.js";

const send = (db, { event, orderId = null, orderRequestId = null, body, link, linkLabel }) =>
  dispatch(db, {
    event,
    orderId,
    orderRequestId,
    entries: superTelegramEntries({ body, link, linkLabel }),
  });

const orderLabel = (order) => `${order.order_number} · ${order.business_name}`;

const fullName = (first, last) => [first, last].filter(Boolean).join(" ");

async function notifyOrderCreated(db, order) {
  return send(db, {
    event: "order_created",
    orderId: order.id,
    body: `🛒 Nuevo pedido ${orderLabel(order)} · ${order.items_count} art · ${money(order.total)}`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyOrderCancelledByCustomer(db, order, { actorUid } = {}) {
  if (!actorUid || actorUid !== order.user_id) return [];
  return send(db, {
    event: "order_status_changed",
    orderId: order.id,
    body: `❌ Pedido ${orderLabel(order)} cancelado por el cliente`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyDriverRequest(db, user) {
  const name = fullName(user.first_name, user.last_name) || user.email || user.phone;
  return send(db, {
    event: "driver_request",
    body: `🧑‍✈️ ${name} (${user.phone || user.email}) quiere ser repartidor`,
    link: superDriverRequestsLink(user),
    linkLabel: "Revisar solicitud",
  });
}

async function notifyBusinessCreated(db, business, user) {
  const name = fullName(user.first_name, user.last_name) || user.email || user.phone;
  return send(db, {
    event: "business_created",
    body: `🏪 ${name} (${user.phone || user.email}) creó "${business.name}"`,
    link: superBusinessesLink(),
    linkLabel: "Ver tienda",
  });
}

async function notifyBusinessRequest(db, business, user) {
  const name = fullName(user.first_name, user.last_name) || user.email || user.phone;
  return send(db, {
    event: "business_request",
    body: `🏪 ${name} (${user.phone || user.email}) solicita abrir "${business.name}"`,
    link: superBusinessRequestsLink(),
    linkLabel: "Revisar solicitud",
  });
}

async function notifyFraudReport(db, order) {
  const driver = fullName(order.driver_first_name, order.driver_last_name);
  return send(db, {
    event: "fraud_report",
    orderId: order.id,
    body: `🚨 Fraude reportado · pedido ${orderLabel(order)}${driver ? ` · ${driver}` : ""}`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyNoDriverAvailable(db, order) {
  return send(db, {
    event: "order_no_driver",
    orderId: order.id,
    body: `⚠️ Pedido ${orderLabel(order)} sin repartidor en zona · ${money(order.total)}`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyOrderReleased(db, order) {
  return send(db, {
    event: "order_released",
    orderId: order.id,
    body: `⏱️ Pedido ${orderLabel(order)} liberado por inactividad del repartidor`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyUnacceptedOrder(db, order, minutes) {
  return send(db, {
    event: "order_unaccepted",
    orderId: order.id,
    body: `⏳ Pedido ${orderLabel(order)} sin aceptar hace ${minutes} min · ${money(order.total)}`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyOrderUnfulfilled(db, order) {
  const reason = order.unfulfilled_reason ? ` · ${order.unfulfilled_reason}` : "";
  return send(db, {
    event: "order_status_changed",
    orderId: order.id,
    body: `📋 Pedido ${orderLabel(order)} no surtido${reason}`,
    link: superOrdersLink(order),
    linkLabel: "Ver pedido",
  });
}

async function notifyCustomerSuspended(db, customer, { permanent, untilText }) {
  const status = permanent ? "permanente" : untilText ? `hasta ${untilText}` : "temporal";
  return send(db, {
    event: "customer_suspended",
    body: `🚫 Cliente suspendido (${status})${customer.first_name ? ` · ${customer.first_name}` : ""}`,
    link: superCustomerLink(customer),
    linkLabel: "Ver usuario",
  });
}

async function notifyReturnFailed(db, { orderId, driverName }) {
  return send(db, {
    event: "driver_return_failed",
    orderId: orderId || null,
    body: `📦 Devolución no entregada · pedido ${orderId || "-"}${driverName ? ` · ${driverName}` : ""}`,
    link: superOrdersLink({ id: orderId }),
    linkLabel: "Ver pedido",
  });
}

async function notifyOrderRequestCreated(db, request) {
  const clientName =
    [request.client_first_name, request.client_last_name].filter(Boolean).join(" ") || "Cliente";
  const preview = String(request.message || "").replace(/\s+/g, " ").slice(0, 160);
  return send(db, {
    event: "order_request_created",
    orderRequestId: request.id,
    body: `💬 Nueva solicitud ${request.request_number} · ${request.business_name} · ${clientName}: ${preview}`,
    link: superOrderRequestLink(request),
    linkLabel: "Ver solicitud",
  });
}

async function notifyBusinessClaim(db, business, claim) {
  const name = claim.claimant_name || claim.phone;
  const account = claim.user_id ? " · cuenta registrada" : "";
  return send(db, {
    event: "business_claim",
    body: `🏪 ${name} (${claim.phone}) reclama el perfil de "${business.name}"${account}`,
    link: superBusinessClaimsLink(),
    linkLabel: "Revisar reclamo",
  });
}

export {
  notifyOrderCreated,
  notifyOrderCancelledByCustomer,
  notifyDriverRequest,
  notifyBusinessCreated,
  notifyBusinessRequest,
  notifyBusinessClaim,
  notifyOrderRequestCreated,
  notifyFraudReport,
  notifyNoDriverAvailable,
  notifyOrderReleased,
  notifyUnacceptedOrder,
  notifyOrderUnfulfilled,
  notifyCustomerSuspended,
  notifyReturnFailed,
};
export default {
  notifyOrderCreated,
  notifyOrderCancelledByCustomer,
  notifyDriverRequest,
  notifyBusinessCreated,
  notifyBusinessRequest,
  notifyBusinessClaim,
  notifyOrderRequestCreated,
  notifyFraudReport,
  notifyNoDriverAvailable,
  notifyOrderReleased,
  notifyUnacceptedOrder,
  notifyOrderUnfulfilled,
  notifyCustomerSuspended,
  notifyReturnFailed,
};
