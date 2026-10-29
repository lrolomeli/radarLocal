import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, Navigation, Info } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const radiusToValue = (profile) => String(profile?.service_radius_km ?? profile?.radius_km ?? "0.5");

const ZonePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [updating, setUpdating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [radius, setRadius] = useState("0.5");
  const [baseline, setBaseline] = useState(null);
  const initializedRef = useRef(false);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  useEffect(() => {
    if (!profile || initializedRef.current) return;
    initializedRef.current = true;
    const initial = radiusToValue(profile);
    setRadius(initial);
    setBaseline(initial);
  }, [profile]);

  const current = {
    latitude: profile?.base_latitude ?? null,
    longitude: profile?.base_longitude ?? null,
  };
  const hasBase = current.latitude != null && current.longitude != null;
  const hasChanges = baseline !== null && radius !== baseline;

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

  const save = async () => {
    const value = Number(radius);
    if (!Number.isFinite(value) || value <= 0 || value > 999) {
      return push("El radio debe estar entre 0.1 y 999 km", "error");
    }
    setSaving(true);
    try {
      await driverService.setZone({ service_radius_km: value });
      const next = String(value);
      setRadius(next);
      setBaseline(next);
      refresh();
      push("Radio de cobertura actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <Navigation size={14} /> Mi ubicación
        </h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          Solo verás pedidos donde el negocio y el cliente estén dentro de tu radio.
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

        {!hasBase && (
          <p className="flex items-start gap-1.5 text-ate-2xs text-ate-amber mt-3 mb-0">
            <Info size={12} className="mt-0.5 shrink-0" />
            Configura tu ubicación para aparecer disponible ante los clientes.
          </p>
        )}

        <label className="block mt-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Radio de cobertura (km)
          </span>
          <input
            type="number"
            min="0.1"
            max="999"
            step="0.1"
            inputMode="decimal"
            value={radius}
            onChange={(e) => setRadius(e.target.value)}
            className={inputClass}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Se mide desde tu ubicación hasta el negocio y hasta el cliente.
          </span>
        </label>
      </section>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default ZonePage;
