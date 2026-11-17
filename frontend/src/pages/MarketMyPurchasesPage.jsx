import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, Receipt } from "lucide-react";
import { marketService } from "../services/marketService.js";
import MarketPurchaseCard from "../components/market/MarketPurchaseCard.jsx";
import EmptyState from "../ui/EmptyState.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import { formatCount } from "../utils/market.js";

const MarketMyPurchasesPage = () => {
  const { data: purchases = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["market", "mine"],
    queryFn: () => marketService.mine(),
  });

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Mis compras</h1>
            <p className="m-0 mt-0.5 text-ate-2xs text-ate-text-hint">
              {isLoading
                ? "Cargando…"
                : `${formatCount(purchases.length)} ${
                    purchases.length === 1 ? "registro" : "registros"
                  } en el Mercado`}
            </p>
          </div>
          <Link
            to="/mercado/registrar"
            className="ue-touch-target inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
          >
            <Plus size={14} /> Registrar
          </Link>
        </div>
        <p className="m-0 mt-2 text-ate-2xs text-ate-text-hint">
          Tus registros son públicos salvo los que marcaste como anónimos. Ayudan a la comunidad a
          saber dónde conviene comprar.
        </p>
      </section>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="No pudimos cargar tus compras"
          description="Revisa tu conexión e intenta de nuevo."
          onRetry={refetch}
        />
      ) : !purchases.length ? (
        <EmptyState
          icon={Receipt}
          title="Aún no registras compras"
          description="Cuando compres algo, registra el producto y el precio para ayudar a la comunidad."
          action={
            <Link
              to="/mercado/registrar"
              className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
            >
              <Plus size={14} /> Registrar compra
            </Link>
          }
        />
      ) : (
        <ul className="list-none p-0 m-0 space-y-2">
          {purchases.map((purchase) => (
            <li key={purchase.id}>
              <MarketPurchaseCard purchase={purchase} showStatus reportable={false} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};

export default MarketMyPurchasesPage;
