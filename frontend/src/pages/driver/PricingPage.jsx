import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice } from "../../utils/units.js";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const pricingToValues = (profile) => ({
  baseFee: String(profile?.delivery_base_fee ?? "5"),
  pricePerKm: String(profile?.delivery_price_per_km ?? "20"),
  factor: String(profile?.delivery_distance_factor ?? "2"),
  minFee: String(profile?.delivery_min_fee ?? "10"),
  maxFee:
    profile?.delivery_max_fee === null || profile?.delivery_max_fee === undefined
      ? ""
      : String(profile.delivery_max_fee),
});

const PricingPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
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

  const hasChanges = baseline !== null && JSON.stringify(values) !== JSON.stringify(baseline);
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
        delivery_base_fee: baseFee,
        delivery_price_per_km: pricePerKm,
        delivery_distance_factor: Number(values.factor),
        delivery_min_fee: minFee,
        delivery_max_fee: maxFee,
      });
      const next = { ...values, maxFee: maxFee === null ? "" : String(maxFee) };
      setValues(next);
      setBaseline(next);
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      push("Precio de envío actualizado", "success");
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
          <Calculator size={14} /> Mi precio de entrega
        </h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          El envío se calcula con la distancia total: tu ubicación al negocio y del negocio al
          cliente.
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

export default PricingPage;
