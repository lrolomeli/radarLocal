import { Link } from "react-router-dom";
import { BadgeCheck, Flag } from "lucide-react";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { formatPrice } from "../../utils/units.js";
import { marketCategoryLabel, rankLabel, relativeDate } from "../../utils/market.js";

const STATUS_LABELS = {
  active: "Visible",
  hidden: "Oculto",
  flagged: "En revisión",
};

const MarketPurchaseCard = ({ purchase, onReport, showStatus = false, reportable = true }) => {
  if (!purchase) return null;
  const userName = purchase.user?.name || (purchase.is_anonymous ? "Un usuario" : "Un usuario");
  const rank = rankLabel(purchase.user?.rank);
  const category = marketCategoryLabel(purchase.category);
  const canReport = reportable && typeof onReport === "function";

  return (
    <article className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
      <div className="flex items-start gap-3">
        <Link
          to={`/${purchase.business.slug}`}
          className="shrink-0 no-underline"
          aria-label={`Ver ${purchase.business.name}`}
        >
          <BusinessLogo
            logo={purchase.business.logo}
            className="w-10 h-10 rounded-full border border-ate-border"
            iconSize={16}
          />
        </Link>

        <div className="flex-1 min-w-0">
          <p className="m-0 text-ate-sm text-ate-text-primary">
            <span className="font-semibold">{userName}</span> compró{" "}
            <span className="font-semibold">{purchase.product_name}</span>
          </p>

          <p className="m-0 mt-0.5 text-ate-xs text-ate-text-secondary">
            en{" "}
            <Link
              to={`/${purchase.business.slug}`}
              className="font-semibold text-ate-text-primary no-underline"
            >
              {purchase.business.name}
            </Link>
            {purchase.business.verified && (
              <BadgeCheck
                size={12}
                className="inline-block ml-1 text-ate-green align-[-2px]"
                aria-label="Negocio verificado"
              />
            )}
          </p>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-ate-2xs text-ate-text-hint">
            <span className="font-bold text-ate-text-primary">{formatPrice(purchase.price)}</span>
            {category && <span>· {category}</span>}
            {purchase.quantity != null && (
              <span>
                · {purchase.quantity}
                {purchase.unit ? ` ${purchase.unit}` : ""}
              </span>
            )}
            <span>· {relativeDate(purchase.purchased_at)}</span>
            {rank && <span>· {rank}</span>}
            {purchase.is_anonymous && <span>· anónimo</span>}
          </div>

          {showStatus && (
            <span
              className={`inline-block mt-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${
                purchase.status === "active"
                  ? "bg-ate-green/10 text-ate-green"
                  : "bg-ate-bg-badge text-ate-text-secondary"
              }`}
            >
              {STATUS_LABELS[purchase.status] || purchase.status}
            </span>
          )}
        </div>

        {canReport && (
          <button
            type="button"
            onClick={() => onReport(purchase)}
            aria-label="Reportar compra"
            className="grid place-items-center w-8 h-8 shrink-0 rounded-full text-ate-text-hint hover:bg-ate-bg-badge"
          >
            <Flag size={14} />
          </button>
        )}
      </div>
    </article>
  );
};

export default MarketPurchaseCard;
