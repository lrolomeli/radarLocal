import { useQuery } from "@tanstack/react-query";
import { Star, Wallet, Ban } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { formatPrice } from "../../utils/units.js";
import ReputationStars, { levelName } from "../../ui/ReputationStars.jsx";

const DRIVER_MAX_LEVEL = 11;

const formatDateTime = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(
    new Date(value)
  );
};

const ReputationPage = () => {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  if (isLoading) {
    return <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />;
  }

  const level = profile?.reputation_level ?? 0;
  const points = profile?.reputation_points ?? 0;
  const maxEarnings = profile?.max_earnings;

  return (
    <div className="pb-8">
      {profile?.blocked && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mb-4">
          <Ban size={16} className="text-ate-red shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-red m-0">
            Estás bloqueado para recibir pedidos
            {profile.blocked_until ? ` hasta el ${formatDateTime(profile.blocked_until)}` : ""}.
          </p>
        </div>
      )}

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Tu reputación</h2>
        <div className="flex items-center gap-2 mt-3">
          <ReputationStars level={level} size={18} />
          <span className="text-ate-sm font-semibold text-ate-text-primary">{levelName(level)}</span>
        </div>

        <dl className="mt-3 space-y-2 text-ate-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Nivel</dt>
            <dd className="m-0 font-semibold text-ate-text-primary">
              {level} de {DRIVER_MAX_LEVEL}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Puntos</dt>
            <dd className="m-0 text-ate-text-primary">{points} puntos</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Siguiente nivel</dt>
            <dd className="m-0 text-ate-text-primary">
              {level >= DRIVER_MAX_LEVEL
                ? "Nivel máximo alcanzado"
                : "Te falta 1 punto para subir"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
          <Wallet size={15} /> Ganancia por entrega
        </h2>
        <p className="text-ate-xs text-ate-text-secondary m-0">
          Puedes ver hasta{" "}
          <span className="font-semibold text-ate-text-primary">
            {maxEarnings === null || maxEarnings === undefined
              ? "cualquier monto"
              : formatPrice(maxEarnings)}
          </span>{" "}
          por entrega según tu nivel.
        </p>
      </section>

      <p className="flex items-start gap-1.5 text-ate-2xs text-ate-text-hint mt-4 mb-0">
        <Star size={12} className="mt-0.5 shrink-0 text-ate-amber" />
        Ganas 1 punto por cada entrega completada y pierdes 1 al rechazar un pedido aceptado.
      </p>
    </div>
  );
};

export default ReputationPage;
