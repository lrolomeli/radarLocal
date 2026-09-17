import { Link } from "react-router-dom";
import { Store, Clock, MapPin } from "lucide-react";

const BusinessCard = ({ business }) => (
  <Link
    to={`/${business.slug}`}
    className="block rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden no-underline"
  >
    <div className="relative h-28 bg-ate-bg-badge">
      {business.banner ? (
        <img src={business.banner} alt="" className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <span className="grid place-items-center h-full text-ate-text-hint">
          <Store size={22} />
        </span>
      )}
      <span
        className={`absolute top-2 right-2 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${
          business.is_open ? "bg-ate-green text-white" : "bg-ate-black/80 text-white"
        }`}
      >
        {business.is_open ? "Abierto" : "Cerrado"}
      </span>
      {business.in_range === false && (
        <span className="absolute top-2 left-2 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-red text-white">
          Fuera de rango
        </span>
      )}
    </div>
    <div className="p-3 flex gap-3">
      <span className="relative z-10 grid place-items-center w-11 h-11 shrink-0 rounded-full bg-ate-bg-badge overflow-hidden -mt-7 border-2 border-ate-bg-card">
        {business.logo ? (
          <img src={business.logo} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <Store size={18} className="text-ate-text-primary" />
        )}
      </span>
      <div className="flex-1 min-w-0">
        <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
          {business.name}
        </span>
        {business.description && (
          <span className="block text-ate-2xs text-ate-text-hint line-clamp-1">
            {business.description}
          </span>
        )}
        <span className="flex items-center gap-2 mt-1 text-ate-2xs text-ate-text-hint">
          <span className="inline-flex items-center gap-1">
            <Clock size={11} /> {business.products_count} productos
          </span>
          {business.distance_km !== null && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} /> {business.distance_km} km
            </span>
          )}
        </span>
      </div>
    </div>
  </Link>
);

export default BusinessCard;
