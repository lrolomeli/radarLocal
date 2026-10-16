import { Store } from "lucide-react";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

const SCROLL_BY_PAD = {
  4: "list-none p-0 m-0 flex gap-3 overflow-x-auto pb-1 -mx-4 px-4",
  5: "list-none p-0 m-0 flex gap-3 overflow-x-auto pb-1 -mx-5 px-5",
};

const Slide = ({ business, renderLink }) => (
  <li className="shrink-0 w-56 rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden">
    {renderLink(
      business,
      <>
        <span className="block aspect-[16/10] bg-ate-bg-badge">
          {business.banner ? (
            <img
              src={business.banner}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="grid place-items-center h-full text-ate-text-hint">
              <Store size={22} />
            </span>
          )}
        </span>
        <span className="flex items-center gap-2 p-2.5">
          <BusinessLogo logo={business.logo} className="w-6 h-6 rounded-full" iconSize={12} />
          <span className="min-w-0 flex-1 text-ate-xs font-semibold text-ate-text-primary truncate">
            {business.name}
          </span>
        </span>
      </>
    )}
  </li>
);

const Skeleton = () => (
  <li className="shrink-0 w-56 rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden animate-skeleton-pulse">
    <span className="block aspect-[16/10] bg-ate-bg-badge" />
    <span className="flex items-center gap-2 p-2.5">
      <span className="w-6 h-6 rounded-full bg-ate-bg-badge shrink-0" />
      <span className="block h-3 w-2/3 rounded-ate-sm bg-ate-bg-badge" />
    </span>
  </li>
);

const BusinessCarousel = ({ businesses = [], isLoading, limit = 12, renderLink, pad = 4 }) => {
  const shown = businesses.slice(0, limit);

  if (!isLoading && !shown.length) return null;

  return (
    <ul className={SCROLL_BY_PAD[pad] || SCROLL_BY_PAD[4]}>
      {isLoading
        ? [0, 1, 2].map((i) => <Skeleton key={i} />)
        : shown.map((business) => (
            <Slide key={business.id} business={business} renderLink={renderLink} />
          ))}
    </ul>
  );
};

export default BusinessCarousel;
