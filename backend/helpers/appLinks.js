const appUrl = () => {
  const base = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
  return base.replace(/\/+$/, "");
};

const customerOrderLink = (order) => `${appUrl()}/mis-ordenes/${order.id}`;

const adminOrdersLink = (order) =>
  `${appUrl()}/admin/${order.business_id}/ordenes?order=${order.id}`;

const superOrdersLink = (order) => `${appUrl()}/super/ordenes?order=${order.id}`;

const staffOrderLink = (order, role) =>
  role === "business" ? adminOrdersLink(order) : superOrdersLink(order);

const driverAvailableLink = () => `${appUrl()}/repartidor/disponibles`;

const driverReputationLink = () => `${appUrl()}/repartidor/reputacion`;

const driverReturnsLink = () => `${appUrl()}/repartidor/devoluciones`;

const customerAccountLink = () => `${appUrl()}/cuenta`;

const superDriverRequestsLink = (user) => {
  const q = String(user?.phone || user?.email || "").trim();
  const query = q ? `?view=requests&q=${encodeURIComponent(q)}` : "?view=requests";
  return `${appUrl()}/super/usuarios${query}`;
};

const superCustomerLink = (user) => {
  const q = String(user?.phone || user?.email || "").trim();
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return `${appUrl()}/super/usuarios${query}`;
};

export {
  appUrl,
  customerOrderLink,
  adminOrdersLink,
  superOrdersLink,
  staffOrderLink,
  driverAvailableLink,
  driverReputationLink,
  driverReturnsLink,
  customerAccountLink,
  superDriverRequestsLink,
  superCustomerLink,
};
export default {
  appUrl,
  customerOrderLink,
  adminOrdersLink,
  superOrdersLink,
  staffOrderLink,
  driverAvailableLink,
  driverReputationLink,
  driverReturnsLink,
  customerAccountLink,
  superDriverRequestsLink,
  superCustomerLink,
};
