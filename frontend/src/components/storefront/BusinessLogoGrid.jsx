import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

const MAX_BUSINESSES = 7;

const BusinessLogoGrid = ({ businesses = [] }) => {
  const shown = businesses.slice(0, MAX_BUSINESSES);

  return (
    <div className="grid grid-cols-4 gap-x-3 gap-y-3">
      {shown.map((business) => (
        <Link
          key={business.id}
          to={`/${business.slug}`}
          aria-label={business.name}
          className="aspect-square grid place-items-center rounded-ate-full bg-ate-bg-card border border-ate-border overflow-hidden no-underline"
        >
          <BusinessLogo
            logo={business.logo}
            className="w-full h-full p-2"
            fallbackBg={false}
            iconClassName="text-ate-text-hint"
            iconSize={22}
          />
        </Link>
      ))}

      <Link
        to="/negocios"
        aria-label="Ver más negocios"
        className="aspect-square grid place-items-center rounded-ate-full bg-ate-bg-card border border-ate-border no-underline text-ate-text-secondary"
      >
        <span className="flex flex-col items-center gap-1">
          <Plus size={16} />
          <span className="text-ate-3xs font-semibold leading-none">Ver más</span>
        </span>
      </Link>
    </div>
  );
};

export default BusinessLogoGrid;
