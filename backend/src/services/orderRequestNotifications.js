import { dispatch, resolveRecipients } from "./notificationService.js";
import { staffOrderRequestLink } from "../../helpers/appLinks.js";

async function notifyOrderRequestCreated(db, request) {
  const { staff, businessName } = await resolveRecipients(db, request);
  const clientName =
    [request.client_first_name, request.client_last_name].filter(Boolean).join(" ") || "Un cliente";
  const phone = request.contact_phone || request.client_phone || "";
  const preview = String(request.message || "").replace(/\s+/g, " ").slice(0, 240);
  const entries = [];

  for (const person of staff) {
    const link = staffOrderRequestLink(request, person.role);
    if (person.role === "business") {
      entries.push({
        channel: "email",
        recipient: person.email,
        role: person.role,
        subject: `Nueva solicitud ${request.request_number} en ${businessName}`,
        body: `Hola ${person.first_name || ""}.\n\n${clientName}${
          phone ? ` (${phone})` : ""
        } envió una solicitud a ${businessName}:\n\n"${request.message}"\n\nResponde por WhatsApp para confirmar el pedido.`,
        link,
        linkLabel: "Ver solicitud",
      });
    }
    entries.push({
      channel: "whatsapp",
      recipient: person.phone,
      role: person.role,
      body: `Nueva solicitud ${request.request_number} en ${businessName} · ${clientName}${
        phone ? ` (${phone})` : ""
      }: ${preview}`,
      link,
    });
  }

  return dispatch(db, {
    event: "order_request_created",
    orderRequestId: request.id,
    entries,
  });
}

export { notifyOrderRequestCreated };
export default { notifyOrderRequestCreated };
