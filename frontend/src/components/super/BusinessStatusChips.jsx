const chipClass = "text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border";

const BusinessStatusChips = ({ business, className = "" }) => (
  <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
    <span
      className={`${chipClass} ${
        business.active ? "text-ate-green border-ate-green/40" : "text-ate-text-hint border-ate-border"
      }`}
    >
      {business.active ? "Activo" : "Inactivo"}
    </span>
    {business.publication_pending && (
      <span className={`${chipClass} text-ate-amber border-ate-amber/40`}>Por publicar</span>
    )}
    {business.consent_status === "approved" ? (
      <span className={`${chipClass} text-ate-green border-ate-green/40`}>Autorizado</span>
    ) : business.consent_status === "pending" ? (
      <span className={`${chipClass} text-ate-amber border-ate-amber/40`}>
        Consentimiento en revisión
      </span>
    ) : (
      <span className={`${chipClass} text-ate-red border-ate-red/40`}>Sin verificar</span>
    )}
    {business.orders_paused && (
      <span className={`${chipClass} text-ate-amber border-ate-amber/40`}>Pausado</span>
    )}
    {business.reputation_exempt && (
      <span className={`${chipClass} text-ate-amber border-ate-amber/40`}>Sin límite</span>
    )}
    {business.home_hidden && (
      <span className={`${chipClass} text-ate-text-hint border-ate-border`}>Oculto del home</span>
    )}
    {business.direct_sales_enabled && (
      <span className={`${chipClass} text-ate-text-link border-ate-text-link/40`}>
        Venta directa
      </span>
    )}
    {business.pickup_enabled && (
      <span className={`${chipClass} text-ate-text-link border-ate-text-link/40`}>
        Pickup
      </span>
    )}
    {business.self_fulfillment_status === "requested" && (
      <span className={`${chipClass} text-ate-amber border-ate-amber/40`}>Solicita independiente</span>
    )}
    {business.self_fulfillment_status === "suspended" && (
      <span className={`${chipClass} text-ate-red border-ate-red/40`}>Independiente suspendida</span>
    )}
  </div>
);

export default BusinessStatusChips;
