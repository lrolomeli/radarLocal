import { useQuery } from "@tanstack/react-query";
import { History, Star, Truck } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import DriverLevelBadge from "../../components/driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../../components/driver/DriverRatingSummary.jsx";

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
  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const { data: entries, isLoading: loadingHistory } = useQuery({
    queryKey: ["driver", "history"],
    queryFn: () => driverService.history(),
  });

  const level = profile?.level ?? 0;
  const levelPoints = Number(profile?.level_points) || 0;
  const floorPoints = Number(profile?.level_floor_points) || 0;
  const nextPoints = profile?.next_level_points;
  const pointsToNext = profile?.points_to_next_level;
  const levelSpan = nextPoints === null ? 0 : Math.max(1, nextPoints - floorPoints);
  const levelDone = Math.max(0, Math.min(levelSpan, levelPoints - floorPoints));
  const progressPct = nextPoints === null ? 100 : Math.round((levelDone / levelSpan) * 100);

  return (
    <div className="pb-8">
      {loadingProfile ? (
        <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse mb-4" />
      ) : (
        <>
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Tu nivel</h2>
            <div className="flex items-center gap-2 mt-3">
              <span className="text-ate-3xl font-bold leading-none text-ate-text-primary">
                {level}
              </span>
              <DriverLevelBadge level={level} />
            </div>

            <div className="mt-3 h-2 rounded-ate-full bg-ate-bg-badge overflow-hidden">
              <div
                className="h-full rounded-ate-full bg-ate-amber transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2 mb-0 text-ate-xs text-ate-text-secondary">
              {pointsToNext === null
                ? "Nivel máximo alcanzado"
                : `Te faltan ${pointsToNext} puntos para subir de nivel`}
            </p>
          </section>

          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Tu reputación</h2>
            <div className="mt-3">
              <DriverRatingSummary
                average={profile?.rating_average}
                count={profile?.rating_count}
                size="lg"
              />
            </div>
            <p className="mt-2 mb-0 text-ate-2xs text-ate-text-hint">
              Promedio de las calificaciones que dejan los clientes al recibir su pedido.
            </p>
          </section>

          <p className="flex items-start gap-1.5 text-ate-2xs text-ate-text-hint mt-0 mb-5">
            <Star size={12} className="mt-0.5 shrink-0 text-ate-amber" />
            Ganas puntos al entregar rápido y con buenas calificaciones. Si el cliente no califica,
            se toman 5 estrellas para los puntos de nivel.
          </p>
        </>
      )}

      <section>
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <History size={14} /> Historial de entregas
        </h2>
        <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
          Por privacidad solo verás el número de pedido y la fecha de entrega.
        </p>

        {loadingHistory ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-14 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
              />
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
            <p className="text-ate-sm text-ate-text-secondary m-0">
              Todavía no has entregado pedidos.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};

export default HistoryPage;
