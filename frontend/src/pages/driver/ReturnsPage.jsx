import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageOpen, Store } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const STATUS_LABELS = {
  pending_return: "Pendiente de devolución",
  completed: "Devuelta en oficinas",
  failed: "No entregada a tiempo",
};

const formatDateTime = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(
    new Date(value)
  );
};

const ReturnsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [codes, setCodes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const { data: reports, isLoading } = useQuery({
    queryKey: ["driver", "returns"],
    queryFn: () => driverService.returns(),
  });

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const office = profile?.office;
  const officeMapUrl =
    office?.latitude != null && office?.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${office.latitude},${office.longitude}`
      : null;

  const submit = async (report) => {
    const code = (codes[report.id] || "").trim();
    if (!code) {
      push("Ingresa el código que te dieron en oficinas", "error");
      return;
    }
    setBusyId(report.id);
    try {
      await driverService.completeReturn(report.id, code);
      push("Devolución confirmada. Recibirás tu pago y +1 punto.", "success");
      setCodes((prev) => ({ ...prev, [report.id]: "" }));
      queryClient.invalidateQueries({ queryKey: ["driver"] });
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) {
    return <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />;
  }

  if (!reports?.length) {
    return (
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
        <PackageOpen size={26} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">No tienes devoluciones pendientes.</p>
        <Link
          to="/repartidor/activo"
          className="inline-block mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
        >
          Ver mi entrega
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-8 space-y-4">
      {reports.map((report) => {
        const pending = report.status === "pending_return";
        return (
          <article key={report.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="text-ate-sm font-bold text-ate-text-primary">
                {report.order_number}
              </span>
              <span
                className={`rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${
                  pending
                    ? "bg-ate-amber-bg text-ate-amber"
                    : report.status === "completed"
                      ? "bg-ate-green/10 text-ate-green"
                      : "bg-ate-red/10 text-ate-red"
                }`}
              >
                {STATUS_LABELS[report.status] || report.status}
              </span>
            </div>

            <p className="text-ate-xs text-ate-text-secondary mt-2 mb-0">
              Reportado el {formatDateTime(report.created_at)}
            </p>
            <p className="text-ate-2xs text-ate-text-hint mt-1 mb-0">{report.reason}</p>

            {report.status === "completed" && report.driver_payout != null && (
              <p className="text-ate-xs text-ate-text-primary mt-2 mb-0 font-semibold">
                Pago registrado: ${Number(report.driver_payout).toFixed(2)}
              </p>
            )}

            {pending && (
              <div className="mt-3 pt-3 border-t border-ate-border">
                <p className="flex items-start gap-1.5 text-ate-2xs text-ate-text-hint m-0">
                  <Store size={13} className="mt-0.5 shrink-0" />
                  Lleva el producto a las oficinas de Aytencargo. Ahí te darán el código del
                  pedido; ingrésalo para confirmar la devolución y recibir tu pago.
                </p>
                {(office?.address || officeMapUrl) && (
                  <p className="text-ate-2xs text-ate-text-secondary mt-1 mb-0">
                    Oficina:{" "}
                    {officeMapUrl ? (
                      <a
                        href={officeMapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-ate-text-link font-semibold no-underline"
                      >
                        {office?.address || "Ver ubicación en el mapa"}
                      </a>
                    ) : (
                      office?.address
                    )}
                  </p>
                )}
                <div className="flex gap-2 mt-3">
                  <input
                    value={codes[report.id] || ""}
                    onChange={(e) =>
                      setCodes((prev) => ({ ...prev, [report.id]: e.target.value }))
                    }
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Código de oficina"
                    aria-label="Código de devolución"
                    className="flex-1 h-12 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary tracking-[0.2em] focus:outline-none focus:border-ate-border-strong"
                  />
                  <button
                    type="button"
                    onClick={() => submit(report)}
                    disabled={busyId === report.id}
                    className="ue-touch-target px-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};

export default ReturnsPage;
