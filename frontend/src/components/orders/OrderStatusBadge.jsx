const STATUS = {
  pending: { label: "Pendiente", className: "bg-ate-amber-bg text-ate-amber" },
  accepted: { label: "Aceptado", className: "bg-ate-text-link/10 text-ate-text-link" },
  at_store: { label: "En la tienda", className: "bg-ate-text-link/10 text-ate-text-link" },
  ready: { label: "Listo para recoger", className: "bg-ate-green/10 text-ate-green" },
  on_the_way: { label: "En camino", className: "bg-ate-text-link/10 text-ate-text-link" },
  out_for_delivery: { label: "En camino", className: "bg-ate-text-link/10 text-ate-text-link" },
  arrived: { label: "En tu domicilio", className: "bg-ate-text-link/10 text-ate-text-link" },
  delivered: { label: "Entregado", className: "bg-ate-green/10 text-ate-green" },
  cancelled: { label: "Cancelado", className: "bg-ate-bg-badge text-ate-text-hint" },
  unfulfilled: { label: "No surtido", className: "bg-ate-red/10 text-ate-red" },
};

export const statusLabel = (status) => STATUS[status]?.label || status;

const OrderStatusBadge = ({ status, className = "" }) => {
  const config = STATUS[status] || { label: status, className: "bg-ate-bg-badge text-ate-text-secondary" };
  return (
    <span className={`rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${config.className} ${className}`}>
      {config.label}
    </span>
  );
};

export default OrderStatusBadge;
