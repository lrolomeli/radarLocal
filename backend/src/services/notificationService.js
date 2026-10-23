import { emailTransporter, mailFrom, mailReplyTo } from "../../helpers/notifications.js";
import { sendTelegram } from "../../helpers/telegram.js";
import { itemsSummary, money, orderText } from "../../helpers/orderText.js";
import {
  customerOrderLink,
  staffOrderLink,
  driverAvailableLink,
  driverReputationLink,
  superDriverRequestsLink,
} from "../../helpers/appLinks.js";

const SEND_TIMEOUT_MS = 8000;
const LINK_COLOR = "#16A34A";

const appName = () => process.env.APP_NAME || "Aytencargo";

const withTimeout = (promise, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label}: tiempo de espera agotado`)), SEND_TIMEOUT_MS)
    ),
  ]);

const e164 = (phone) => {
  const raw = String(phone || "").replace(/[^\d+]/g, "");
  if (!raw) return "";
  if (raw.startsWith("+")) return raw;
  return `+52${raw}`;
};

const buildEmailHtml = ({ content, link, linkLabel }) => {
  const body = `<div style="font-family:sans-serif;white-space:pre-line">${content}</div>`;
  if (!link) return body;
  const label = linkLabel || "Ver en la plataforma";
  return `${body}<div style="font-family:sans-serif;text-align:center;margin:24px 0"><a href="${link}" style="display:inline-block;padding:14px 28px;background:${LINK_COLOR};color:#fff;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px;">${label} →</a></div>`;
};

async function sendEmail({ recipient, subject, text, body, html, link, linkLabel }) {
  if (!recipient) return { status: "skipped", error: "sin correo" };
  if (!emailTransporter) return { status: "skipped", error: "SMTP no configurado" };
  const content = text ?? body ?? "";
  const replyTo = mailReplyTo();
  await withTimeout(
    emailTransporter.sendMail({
      from: `"${appName()}" <${mailFrom()}>`,
      to: recipient,
      ...(replyTo ? { replyTo } : {}),
      subject,
      text: link ? `${content}\n\n${link}` : content,
      html: html || buildEmailHtml({ content, link, linkLabel }),
    }),
    "email"
  );
  return { status: "sent" };
}

async function sendWhatsApp({ recipient, body, link }) {
  if (!recipient) return { status: "skipped", error: "sin teléfono" };
  if (process.env.WHATSAPP_DISABLED === "true") {
    return { status: "skipped", error: "WhatsApp deshabilitado" };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!sid || !token || !from) return { status: "skipped", error: "Twilio no configurado" };

  const auth = `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
  const fromValue = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;
  const message = link ? `${body}\n\n${link}` : body;
  const response = await withTimeout(
    fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: auth,
      },
      body: new URLSearchParams({
        From: fromValue,
        To: `whatsapp:${e164(recipient)}`,
        Body: message,
      }),
    }),
    "whatsapp"
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(`Twilio ${response.status}: ${data.message || "error"}`);
  }
  return { status: "sent" };
}

async function persist(db, event, orderId, results) {
  if (!results.length) return;
  const values = [];
  const placeholders = results.map((item, index) => {
    const base = index * 7;
    values.push(
      item.channel,
      event,
      item.recipient ? String(item.recipient).slice(0, 320) : null,
      item.role || null,
      orderId || null,
      item.subject ? String(item.subject).slice(0, 255) : null,
      item.body || null
    );
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`;
  });
  await db(
    `INSERT INTO notifications (channel, event, recipient, recipient_role, order_id, subject, body)
     VALUES ${placeholders.join(", ")}`,
    values
  );

  for (const item of results) {
    await db(
      `UPDATE notifications SET status = $1, error = $2
       WHERE id = (
         SELECT id FROM notifications
         WHERE event = $3 AND channel = $4 AND recipient IS NOT DISTINCT FROM $5 AND order_id IS NOT DISTINCT FROM $6
         ORDER BY id DESC LIMIT 1
       )`,
      [item.status, item.error || null, event, item.channel, item.recipient || null, orderId || null]
    );
  }
}

const sendByChannel = (entry) => {
  if (entry.channel === "email") return sendEmail(entry);
  if (entry.channel === "telegram") return sendTelegram(entry);
  return sendWhatsApp(entry);
};

async function dispatch(db, { event, orderId, entries }) {
  const results = [];
  for (const entry of entries) {
    let status = "skipped";
    let error = null;
    try {
      const result = await sendByChannel(entry);
      status = result.status;
      error = result.error || null;
    } catch (err) {
      status = "error";
      error = err.message;
    }
    results.push({ ...entry, status, error });
  }
  await persist(db, event, orderId, results);

  for (const item of results) {
    if (item.status !== "sent") {
      console.log(`[notify:${event}] ${item.channel} → ${item.recipient || "-"} (${item.status}: ${item.error})`);
    }
  }
  return results;
}

async function resolveRecipients(db, order) {
  const { rows: business } = await db("SELECT name FROM businesses WHERE id = $1", [order.business_id]);
  const { rows: customer } = await db(
    "SELECT uid, email, phone, first_name FROM users WHERE uid = $1",
    [order.user_id]
  );
  const { rows: staff } = await db(
    `SELECT DISTINCT u.uid, u.email, u.phone, u.first_name,
            CASE WHEN u.is_super_admin THEN 'super' ELSE 'business' END AS role
     FROM users u
     WHERE u.is_super_admin = true
        OR EXISTS (
          SELECT 1 FROM business_members m
          WHERE m.user_id = u.uid AND m.business_id = $1 AND m.role = 'admin'
        )`,
    [order.business_id]
  );
  return {
    customer: customer[0] || null,
    staff,
    businessName: business[0]?.name || "el negocio",
  };
}

async function notifyOrderCreated(db, order) {
  const { customer, staff, businessName } = await resolveRecipients(db, order);
  const entries = [];

  if (customer) {
    const text = `¡Hola ${customer.first_name || ""}!\n\nRecibimos tu pedido en ${businessName}.\n\n${orderText(order, businessName)}\n\nTe avisaremos cuando el negocio lo acepte.`;
    entries.push({
      channel: "email",
      recipient: customer.email,
      role: "customer",
      subject: `Pedido ${order.order_number} confirmado`,
      body: text,
      link: customerOrderLink(order),
      linkLabel: "Ver mi pedido",
    });
  }

  const isStoreOrder = (order.fulfillment_channel || "aytencargo") === "store";
  for (const person of staff) {
    const link = staffOrderLink(order, person.role);
    if (person.role === "business") {
      entries.push({
        channel: "email",
        recipient: person.email,
        role: person.role,
        subject: `Nuevo pedido ${order.order_number} en ${businessName}`,
        body: isStoreOrder
          ? `Hola ${person.first_name || ""}.\n\nEntró un pedido de venta directa en ${businessName}. La entrega la gestiona la tienda.\n\n${orderText(order, businessName)}`
          : `Hola ${person.first_name || ""}.\n\nEntró un nuevo pedido en ${businessName}.\n\n${orderText(order, businessName)}`,
        link,
        linkLabel: "Ver pedido",
      });
    }
    entries.push({
      channel: "whatsapp",
      recipient: person.phone,
      role: person.role,
      body: `Nuevo pedido ${order.order_number} en ${businessName} · ${order.items_count} artículos · ${money(order.total)}`,
      link,
    });
  }

  return dispatch(db, { event: "order_created", orderId: order.id, entries });
}

const STATUS_MESSAGES = {
  accepted: {
    subject: "Tu pedido fue aceptado",
    customer: (order, businessName) =>
      (order.fulfillment_channel || "aytencargo") === "store"
        ? `Tu pedido ${order.order_number} de ${businessName} fue aceptado y la tienda lo está preparando. Total a pagar: ${money(order.total)}.`
        : `Tu pedido ${order.order_number} de ${businessName} fue aceptado y va en camino. Total a pagar: ${money(order.total)}.`,
  },
  on_the_way: {
    subject: "Tu pedido va en camino",
    customer: (order, businessName) =>
      `Tu pedido ${order.order_number} de ${businessName} va en camino. Total a pagar: ${money(order.total)}.`,
  },
  delivered: {
    subject: "Tu pedido fue entregado",
    customer: (order, businessName) =>
      `Tu pedido ${order.order_number} de ${businessName} fue entregado. ¡Gracias por comprar local!`,
  },
  unfulfilled: {
    subject: "No pudimos surtir tu pedido",
    customer: (order) =>
      `El negocio no ha podido surtir tu mercancía${order.unfulfilled_reason ? `: ${order.unfulfilled_reason}` : "."}`,
  },
};

async function notifyOrderStatusChanged(db, order, { actorUid } = {}) {
  const { customer, staff, businessName } = await resolveRecipients(db, order);
  const entries = [];

  if (order.status === "cancelled") {
    const byCustomer = actorUid && actorUid === order.user_id;
    if (byCustomer) {
      for (const person of staff) {
        entries.push({
          channel: "email",
          recipient: person.email,
          role: person.role,
          subject: `Pedido ${order.order_number} cancelado por el cliente`,
          body: `El cliente canceló el pedido ${order.order_number} de ${businessName}. No lo prepares.`,
          link: staffOrderLink(order, person.role),
          linkLabel: "Ver pedido",
        });
      }
    } else {
      if (customer) {
        entries.push({
          channel: "email",
          recipient: customer.email,
          role: "customer",
          subject: `Pedido ${order.order_number} cancelado`,
          body: `Tu pedido ${order.order_number} de ${businessName} fue cancelado.`,
          link: customerOrderLink(order),
          linkLabel: "Ver mi pedido",
        });
      }
    }
    return dispatch(db, { event: "order_status_changed", orderId: order.id, entries });
  }

  if (order.status === "unfulfilled") {
    if (customer) {
      const message = STATUS_MESSAGES.unfulfilled.customer(order);
      const link = customerOrderLink(order);
      entries.push({
        channel: "email",
        recipient: customer.email,
        role: "customer",
        subject: STATUS_MESSAGES.unfulfilled.subject,
        body: `Hola ${customer.first_name || ""}.\n\n${message}`,
        link,
        linkLabel: "Ver mi pedido",
      });
      entries.push({
        channel: "whatsapp",
        recipient: customer.phone,
        role: "customer",
        body: message,
        link,
      });
    }
    for (const person of staff) {
      entries.push({
        channel: "email",
        recipient: person.email,
        role: person.role,
        subject: `Pedido ${order.order_number} marcado como no surtido`,
        body: `El pedido ${order.order_number} de ${businessName} quedó como no surtido.`,
        link: staffOrderLink(order, person.role),
        linkLabel: "Ver pedido",
      });
    }
    return dispatch(db, { event: "order_status_changed", orderId: order.id, entries });
  }

  const config = STATUS_MESSAGES[order.status];
  if (config && customer) {
    const message = config.customer(order, businessName);
    const link = customerOrderLink(order);
    entries.push({
      channel: "email",
      recipient: customer.email,
      role: "customer",
      subject: config.subject,
      body: message,
      link,
      linkLabel: "Ver mi pedido",
    });
    entries.push({
      channel: "whatsapp",
      recipient: customer.phone,
      role: "customer",
      body: message,
      link,
    });
  }

  return dispatch(db, { event: "order_status_changed", orderId: order.id, entries });
}

async function notifyOrderModified(db, order) {
  const { staff, businessName } = await resolveRecipients(db, order);
  const entries = staff.map((person) => ({
    channel: "email",
    recipient: person.email,
    role: person.role,
    subject: `Pedido ${order.order_number} modificado`,
    body: `El cliente modificó el pedido ${order.order_number} de ${businessName}.\n\n${orderText(order, businessName)}`,
    link: staffOrderLink(order, person.role),
    linkLabel: "Ver pedido",
  }));
  return dispatch(db, { event: "order_modified", orderId: order.id, entries });
}

async function notifyDriversOrderAvailable(db, order, drivers) {
  const entries = [];
  for (const driver of drivers) {
    if (!driver.email) continue;
    entries.push({
      channel: "email",
      recipient: driver.email,
      role: "driver",
      subject: `Nuevo pedido disponible · ${order.order_number}`,
      body: [
        `Hola ${driver.first_name || ""}.`,
        "",
        `Hay un nuevo pedido disponible cerca de ti en ${order.business_name}.`,
        "",
        itemsSummary(order) || "• (sin productos)",
        "",
        `Total del pedido: ${money(order.total)}`,
        "",
        `Entra a ${appName()} para aceptarlo antes que otro repartidor.`,
      ].join("\n"),
      link: driverAvailableLink(),
      linkLabel: "Ver pedidos disponibles",
    });
  }
  if (!entries.length) return [];
  return dispatch(db, { event: "order_available", orderId: order.id, entries });
}

async function resolveSuperAdmins(db) {
  const { rows } = await db(
    "SELECT uid, email, phone, first_name FROM users WHERE is_super_admin = true AND suspended = false"
  );
  return rows;
}

async function notifyDriverRequest(db, user) {
  const supers = await resolveSuperAdmins(db);
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email || user.phone;
  const body = `${name} (${user.phone || user.email}) quiere ser repartidor de ${appName()}.`;
  const link = superDriverRequestsLink(user);
  const entries = [];
  for (const person of supers) {
    entries.push({
      channel: "email",
      recipient: person.email,
      role: "super",
      subject: "Nueva solicitud de repartidor",
      body: `Hola ${person.first_name || ""}.\n\n${body}`,
      link,
      linkLabel: "Revisar solicitud",
    });
    entries.push({
      channel: "whatsapp",
      recipient: person.phone,
      role: "super",
      body,
      link,
    });
  }
  return dispatch(db, { event: "driver_request", orderId: null, entries });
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

export {
  notifyOrderCreated,
  notifyOrderStatusChanged,
  notifyOrderModified,
  notifyDriverRequest,
  notifyDriverBlocked,
  notifyDriversOrderAvailable,
  resolveRecipients,
  sendEmail,
  e164,
  money,
  dispatch,
  appName,
};
export default {
  notifyOrderCreated,
  notifyOrderStatusChanged,
  notifyOrderModified,
  notifyDriverRequest,
  notifyDriverBlocked,
  notifyDriversOrderAvailable,
  resolveRecipients,
};
