import { Link } from "react-router-dom";
import { Store, Plus } from "lucide-react";

const MAX_BUSINESSES = 13;

const BusinessLogoGrid = ({ businesses = [] }) => {
  const shown = businesses.slice(0, MAX_BUSINESSES);

  return (
    <div className="grid grid-cols-7 gap-x-2 gap-y-3">
      {shown.map((business) => (
        <Link
          key={business.id}
          to={`/${business.slug}`}
          aria-label={business.name}
          className="aspect-square grid place-items-center no-underline"
        >
          {business.logo ? (
            <img src={business.logo} alt="" loading="lazy" className="w-full h-full object-contain" />
          ) : (
            <Store size={22} className="text-ate-text-hint" />
          )}
        </Link>
      ))}

      <Link
        to="/negocios"
        aria-label="Ver más negocios"
        className="aspect-square grid place-items-center rounded-ate-md bg-ate-bg-card no-underline text-ate-text-secondary"
      >
        <span className="flex flex-col items-center gap-1">
          <Plus size={16} />
          <span className="text-[10px] font-semibold leading-none">Ver más</span>
        </span>
      </Link>
    </div>
  );
};

export default BusinessLogoGrid;
