import { dispatch, appName } from "./notificationService.js";
import {
  superBusinessesLink,
  superBusinessRequestsLink,
  adminBusinessBrandLink,
} from "../../helpers/appLinks.js";

async function resolveSuperAdmins(db) {
  const { rows } = await db(
    "SELECT uid, email, phone, first_name FROM users WHERE is_super_admin = true AND suspended = false"
  );
  return rows;
}

async function notifyBusinessRequest(db, business, user) {
  const supers = await resolveSuperAdmins(db);
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email || user.phone;
  const body = `${name} (${user.phone || user.email}) solicita abrir el negocio "${business.name}" (${business.slug}).`;
  const link = superBusinessRequestsLink();
  const entries = [];
  for (const person of supers) {
    entries.push({
      channel: "email",
      recipient: person.email,
      role: "super",
      subject: "Nueva solicitud de negocio",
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
  return dispatch(db, { event: "business_request", orderId: null, entries });
}

async function notifyBusinessCreated(db, business, user) {
  const supers = await resolveSuperAdmins(db);
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email || user.phone;
  const body = `${name} (${user.phone || user.email}) creó la tienda "${business.name}" (${business.slug}).`;
  const link = superBusinessesLink();
  const entries = [];
  for (const person of supers) {
    entries.push({
      channel: "email",
      recipient: person.email,
      role: "super",
      subject: "Nueva tienda creada",
      body: `Hola ${person.first_name || ""}.\n\n${body}`,
      link,
      linkLabel: "Ver tienda",
    });
    entries.push({
      channel: "whatsapp",
      recipient: person.phone,
      role: "super",
      body,
      link,
    });
  }
  return dispatch(db, { event: "business_created", orderId: null, entries });
}

async function notifyBusinessPublished(db, business) {
  const { rows } = await db(
    `SELECT DISTINCT u.email, u.first_name
     FROM business_members m
     JOIN users u ON u.uid = m.user_id
     WHERE m.business_id = $1 AND m.role = 'admin' AND u.email IS NOT NULL`,
    [business.id]
  );
  const link = adminBusinessBrandLink(business);
  const entries = rows.map((person) => ({
    channel: "email",
    recipient: person.email,
    role: "business",
    subject: `Tu negocio "${business.name}" ya está publicado`,
    body: `Hola ${person.first_name || ""}.\n\nTu negocio "${business.name}" fue publicado en ${appName()} y ya puede recibir pedidos.`,
    link,
    linkLabel: "Ir a mi negocio",
  }));
  return dispatch(db, { event: "business_published", orderId: null, entries });
}

export { notifyBusinessCreated, notifyBusinessRequest, notifyBusinessPublished };
export default { notifyBusinessCreated, notifyBusinessRequest, notifyBusinessPublished };
