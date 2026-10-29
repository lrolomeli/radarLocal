import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, Navigation, Info, Calculator } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice } from "../../utils/units.js";
import Toggle from "../../ui/Toggle.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const pricingToValues = (profile) => ({
  radius: String(profile?.service_radius_km ?? profile?.radius_km ?? "0.5"),
  baseFee: String(profile?.delivery_base_fee ?? "5"),
  pricePerKm: String(profile?.delivery_price_per_km ?? "20"),
  factor: String(profile?.delivery_distance_factor ?? "2"),
  minFee: String(profile?.delivery_min_fee ?? "10"),
  maxFee:
    profile?.delivery_max_fee === null || profile?.delivery_max_fee === undefined
      ? ""
      : String(profile.delivery_max_fee),
});

const ZonePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [updating, setUpdating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState(pricingToValues());
  const [baseline, setBaseline] = useState(null);
  const initializedRef = useRef(false);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  useEffect(() => {
    if (!profile || initializedRef.current) return;
    initializedRef.current = true;
    const initial = pricingToValues(profile);
    setValues(initial);
    setBaseline(initial);
  }, [profile]);

  const current = {
    latitude: profile?.base_latitude ?? null,
    longitude: profile?.base_longitude ?? null,
  };
  const hasBase = current.latitude != null && current.longitude != null;
  const hasChanges = baseline !== null && JSON.stringify(values) !== JSON.stringify(baseline);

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

  const update = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));

  const preview = (distance) => {
    const baseFee = Number(values.baseFee) || 0;
    const pricePerKm = Number(values.pricePerKm) || 0;
    const factor = Number(values.factor) || 1;
    const minFee = Number(values.minFee) || 0;
    const maxFee = values.maxFee === "" ? null : Number(values.maxFee);
    const raw = baseFee + pricePerKm * distance ** factor;
    const withMin = Math.max(raw, minFee);
    return maxFee === null ? withMin : Math.min(withMin, maxFee);
  };

  const save = async () => {
    const radius = Number(values.radius);
    if (!Number.isFinite(radius) || radius <= 0 || radius > 999) {
      return push("El radio debe estar entre 0.1 y 999 km", "error");
    }
    const baseFee = Number(values.baseFee);
    const pricePerKm = Number(values.pricePerKm);
    const minFee = Number(values.minFee);
    const maxFee = values.maxFee === "" ? null : Number(values.maxFee);
    if ([baseFee, pricePerKm, minFee].some((value) => !Number.isFinite(value) || value < 0)) {
      return push("Las tarifas deben ser números mayores o iguales a 0", "error");
    }
    if (maxFee !== null && (!Number.isFinite(maxFee) || maxFee < minFee)) {
      return push("La tarifa máxima debe ser mayor o igual a la mínima", "error");
    }
    setSaving(true);
    try {
      await driverService.setZone({
        service_radius_km: radius,
        delivery_base_fee: baseFee,
        delivery_price_per_km: pricePerKm,
        delivery_distance_factor: Number(values.factor),
        delivery_min_fee: minFee,
        delivery_max_fee: maxFee,
      });
      const next = { ...values, radius: String(radius), maxFee: maxFee === null ? "" : String(maxFee) };
      setValues(next);
      setBaseline(next);
      refresh();
      push("Zona y precio actualizados", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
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

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <Navigation size={14} /> Mi zona base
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
            value={values.radius}
            onChange={(e) => update("radius", e.target.value)}
            className={inputClass}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Se mide desde tu zona base hasta el negocio y hasta el cliente.
          </span>
        </label>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <Calculator size={14} /> Mi precio de entrega
        </h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          El envío se calcula con la distancia total: tu zona al negocio y del negocio al cliente.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Tarifa base ($)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={values.baseFee}
              onChange={(e) => update("baseFee", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Precio por km ($)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={values.pricePerKm}
              onChange={(e) => update("pricePerKm", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Mínimo ($)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={values.minFee}
              onChange={(e) => update("minFee", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Máximo ($, opcional)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={values.maxFee}
              onChange={(e) => update("maxFee", e.target.value)}
              placeholder="Sin máximo"
              className={inputClass}
            />
          </label>
        </div>

        <label className="block mt-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Cómo crece el precio con la distancia
          </span>
          <select
            value={values.factor}
            onChange={(e) => update("factor", e.target.value)}
            className={inputClass}
          >
            <option value="1">Lineal</option>
            <option value="1.5">Progresiva</option>
            <option value="2">Cuadrática</option>
          </select>
        </label>

        <div className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-3 mt-3">
          <span className="block text-ate-2xs font-semibold text-ate-text-secondary mb-2">
            Vista previa
          </span>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[1, 3, 5].map((distance) => (
              <div key={distance}>
                <span className="block text-ate-2xs text-ate-text-hint">{distance} km</span>
                <span className="block text-ate-xs font-bold text-ate-text-primary">
                  {formatPrice(preview(distance))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default ZonePage;
