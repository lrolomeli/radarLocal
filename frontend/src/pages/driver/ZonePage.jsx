import { useState, lazy, Suspense } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, Navigation, Info } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const ZonePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [updating, setUpdating] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const current = {
    latitude: profile?.base_latitude ?? null,
    longitude: profile?.base_longitude ?? null,
  };
  const hasBase = current.latitude != null && current.longitude != null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["driver"] });

  const updateLocation = () => {
    if (!navigator.geolocation) return push("Tu dispositivo no soporta geolocalización", "error");
    setUpdating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await driverService.setAvailability({
            is_available: profile?.is_available,
            base_latitude: pos.coords.latitude,
            base_longitude: pos.coords.longitude,
          });
          refresh();
          push("Ubicación actualizada", "success");
        } catch (err) {
          push(err.message, "error");
        } finally {
          setUpdating(false);
        }
      },
      () => {
        setUpdating(false);
        push("No pudimos obtener tu ubicación", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleAvailability = async (value) => {
    try {
      await driverService.setAvailability({ is_available: value });
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-8">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-ate-sm font-semibold text-ate-text-primary">
              Disponible para repartir
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">
              Si lo apagas, dejarás de recibir pedidos.
            </span>
          </div>
          <Toggle
            active={Boolean(profile?.is_available)}
            onToggle={toggleAvailability}
            label="Disponibilidad para repartir"
          />
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <Navigation size={15} /> Mi zona base
        </h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          Recibirás pedidos a menos de {profile?.radius_km ?? 0.5} km de este punto.
        </p>

        <button
          type="button"
          onClick={updateLocation}
          disabled={updating}
          className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 mb-3 disabled:opacity-50"
        >
          <Crosshair size={14} /> {updating ? "Actualizando…" : "Actualizar mi ubicación"}
        </button>

        {hasBase ? (
          <Suspense
            fallback={<div className="h-[220px] rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />}
          >
            <MapSection values={current} readOnly compact />
          </Suspense>
        ) : (
          <div className="h-[220px] grid place-items-center rounded-ate-md bg-ate-bg-badge text-ate-2xs text-ate-text-hint px-4 text-center">
            Aún no has configurado tu ubicación. Usa el botón para actualizar tu ubicación y guardar tu zona.
          </div>
        )}

        <p className="flex items-start gap-1.5 text-ate-2xs text-ate-text-hint mt-3 mb-0">
          <Info size={12} className="mt-0.5 shrink-0" />
          Tu zona se actualiza únicamente con tu ubicación actual. Si no hay mapa configurado, la
          ubicación funciona igual para guardar el punto.
        </p>
      </section>
    </div>
  );
};

export default ZonePage;
