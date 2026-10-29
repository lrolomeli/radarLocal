import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

const statusLine = (business) => {
  const parts = [business.is_open ? "Abierto" : "Cerrado"];
  if (business.distance_km !== null && business.distance_km !== undefined) {
    parts.push(`a ${business.distance_km} km`);
  }
  return parts.join(" · ");
};

const SelectedBusinessCard = ({ business, className = "" }) => {
  if (!business) return null;

  return (
    <Link
      to={`/${business.slug}`}
      className={`flex items-center gap-3.5 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 shadow-ate-card no-underline ${className}`}
    >
      <BusinessLogo
        logo={business.logo}
        className="w-12 h-12 shrink-0 rounded-ate-full bg-ate-bg-card border border-ate-border p-1.5"
        fallbackBg={false}
        iconClassName="text-ate-text-hint"
      />
      <span className="flex-1 min-w-0">
        <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
          {business.name}
        </span>
        <span className="block text-ate-2xs text-ate-text-hint truncate">
          {statusLine(business)}
        </span>
      </span>
      <span className="shrink-0 inline-flex items-center gap-1.5 rounded-ate-pill bg-ate-bg-badge px-3 py-2 text-ate-2xs font-semibold text-ate-text-link whitespace-nowrap">
        Ver negocio <ArrowRight size={14} />
      </span>
    </Link>
  );
};

export default SelectedBusinessCard;
