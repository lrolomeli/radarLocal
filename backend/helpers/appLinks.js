const appUrl = () => {
  const base = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
  return base.replace(/\/+$/, "");
};

const customerOrderLink = (order) => `${appUrl()}/mis-ordenes/${order.id}`;

const adminOrdersLink = (order) =>
  `${appUrl()}/admin/${order.business_id}/pedidos?order=${order.id}`;

const superOrdersLink = (order) => `${appUrl()}/super/ordenes/${order.id}`;

const staffOrderLink = (order, role) =>
  role === "business" ? adminOrdersLink(order) : superOrdersLink(order);

const adminOrderRequestLink = (request) =>
  `${appUrl()}/admin/${request.business_id}/solicitudes?request=${request.id}`;

const superOrderRequestLink = (request) =>
  `${appUrl()}/super/solicitudes?request=${request.id}`;

const staffOrderRequestLink = (request, role) =>
  role === "business" ? adminOrderRequestLink(request) : superOrderRequestLink(request);

const customerAccountLink = () => `${appUrl()}/cuenta`;

const superCustomerLink = (user) => {
  const q = String(user?.phone || user?.email || "").trim();
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return `${appUrl()}/super/usuarios${query}`;
};

const superBusinessesLink = () => `${appUrl()}/super/negocios`;
const superBusinessRequestsLink = () => `${appUrl()}/super/altas`;
const superBusinessClaimsLink = () => `${appUrl()}/super/reclamos`;

const adminBusinessBrandLink = (business) => `${appUrl()}/admin/${business.id}/marca`;

export {
  appUrl,
  customerOrderLink,
  adminOrdersLink,
  superOrdersLink,
  staffOrderLink,
  adminOrderRequestLink,
  superOrderRequestLink,
  staffOrderRequestLink,
  customerAccountLink,
  superCustomerLink,
  superBusinessesLink,
  superBusinessRequestsLink,
  superBusinessClaimsLink,
  adminBusinessBrandLink,
};
export default {
  appUrl,
  customerOrderLink,
  adminOrdersLink,
  superOrdersLink,
  staffOrderLink,
  adminOrderRequestLink,
  superOrderRequestLink,
  staffOrderRequestLink,
  customerAccountLink,
  superCustomerLink,
  superBusinessesLink,
  superBusinessRequestsLink,
  superBusinessClaimsLink,
  adminBusinessBrandLink,
};
