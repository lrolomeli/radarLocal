import { useQuery } from "@tanstack/react-query";
import { History, Truck } from "lucide-react";
import { driverService } from "../../services/driverService.js";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const HistoryPage = () => {
  const { data: entries, isLoading } = useQuery({
    queryKey: ["driver", "history"],
    queryFn: () => driverService.history(),
  });

  return (
    <div className="pb-8">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Por privacidad solo verás el número de pedido y la fecha de entrega.
      </p>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : entries?.length ? (
        <ul className="list-none p-0 m-0 space-y-2">
          {entries.map((entry) => (
            <li
              key={`${entry.order_number}-${entry.delivered_at}`}
              className="flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
            >
              <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-green/10">
                <Truck size={14} className="text-ate-green" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-ate-sm font-semibold text-ate-text-primary">
                  {entry.order_number}
                </span>
                <span className="block text-ate-2xs text-ate-text-hint">
                  {formatDate(entry.delivered_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <History size={24} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">Todavía no has entregado pedidos.</p>
        </div>
      )}
    </div>
  );
};

export default HistoryPage;
