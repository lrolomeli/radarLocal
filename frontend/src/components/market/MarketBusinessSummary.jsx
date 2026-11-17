import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Info, ShoppingBasket } from "lucide-react";
import { marketService } from "../../services/marketService.js";
import { formatCount, relativeDate } from "../../utils/market.js";

const MarketBusinessSummary = ({ businessId }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["market", "business", businessId, "stats"],
    queryFn: () => marketService.businessStats(businessId),
    enabled: Boolean(businessId),
    staleTime: 60_000,
  });

  if (!businessId) return null;

  if (isLoading) {
    return (
      <div className="mt-4 h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
    );
  }

  if (!data) return null;

  const count = Number(data.purchases_count) || 0;
  const contributors = Number(data.contributors_count) || 0;

  return (
    <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
      <div className="flex items-center gap-2">
        <ShoppingBasket size={16} className="text-ate-text-secondary" />
        <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Mercado de la comunidad</h2>
      </div>

      {count > 0 ? (
        <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
          <strong className="text-ate-text-primary">{formatCount(count)}</strong>{" "}
          {count === 1 ? "compra registrada" : "compras registradas"}
          {contributors > 0 && ` por ${formatCount(contributors)} ${
            contributors === 1 ? "vecino" : "vecinos"
          }`}
          {data.last_purchase_at && ` · última ${relativeDate(data.last_purchase_at)}`}
        </p>
      ) : (
        <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
          Aún no hay compras registradas en este negocio.
        </p>
      )}

      <p className="m-0 mt-2 flex items-start gap-1.5 text-ate-2xs text-ate-text-hint">
        <Info size={12} className="shrink-0 mt-0.5" />
        Los usuarios registran lo que compraron. El negocio no edita estos datos.
      </p>

      <Link
        to={`/mercado/registrar?negocio=${businessId}`}
        className="mt-2 inline-flex ue-touch-target items-center justify-center rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
      >
        Registrar compra
      </Link>
    </section>
  );
};

export default MarketBusinessSummary;
