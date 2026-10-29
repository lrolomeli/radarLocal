import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, ShieldAlert } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice } from "../../utils/units.js";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const inputClass =
  "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const pricingToValues = (profile) => ({
  blockMeters: String(profile?.delivery_block_meters ?? "250"),
  blockPrice: String(profile?.delivery_block_price ?? "5"),
  riskPct: String(profile?.risk_fee_pct ?? "10"),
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

  const preview = (distanceKm) => {
    const meters = Math.max(1, Number(values.blockMeters) || 0);
    const price = Number(values.blockPrice) || 0;
    const blocks = Math.max(1, Math.ceil((distanceKm * 1000) / meters));
    return blocks * price;
  };

  const riskPreview = 500 * (Math.max(0, Number(values.riskPct) || 0) / 100);

  const save = async () => {
    const blockMeters = parseInt(values.blockMeters, 10);
    const blockPrice = Number(values.blockPrice);
    const riskPct = Number(values.riskPct);
    if (!Number.isInteger(blockMeters) || blockMeters < 1 || blockMeters > 10000) {
      return push("El bloque debe ser un entero entre 1 y 10000 metros", "error");
    }
    if (!Number.isFinite(blockPrice) || blockPrice < 0 || blockPrice > 100000) {
      return push("El precio por bloque debe ser un número entre 0 y 100000", "error");
    }
    if (!Number.isFinite(riskPct) || riskPct < 0 || riskPct > 100) {
      return push("El porcentaje de servicio debe estar entre 0 y 100", "error");
    }
    setSaving(true);
    try {
      await driverService.setZone({
        delivery_block_meters: blockMeters,
        delivery_block_price: blockPrice,
        risk_fee_pct: riskPct,
      });
      const next = {
        blockMeters: String(blockMeters),
        blockPrice: String(blockPrice),
        riskPct: String(riskPct),
      };
      setValues(next);
      setBaseline(next);
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      push("Precio de entrega actualizado", "success");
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
          El envío se calcula por bloques de distancia sobre el recorrido total: tu ubicación al
          negocio y del negocio al cliente.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Metros por bloque
            </span>
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              inputMode="numeric"
              value={values.blockMeters}
              onChange={(e) => update("blockMeters", e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Precio por bloque ($)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={values.blockPrice}
              onChange={(e) => update("blockPrice", e.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <div className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-3 mt-3">
          <span className="block text-ate-2xs font-semibold text-ate-text-secondary mb-2">
            Vista previa de envío
          </span>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[0.25, 1, 5].map((distance) => (
              <div key={distance}>
                <span className="block text-ate-2xs text-ate-text-hint">
                  {distance < 1 ? `${distance * 1000} m` : `${distance} km`}
                </span>
                <span className="block text-ate-xs font-bold text-ate-text-primary">
                  {formatPrice(preview(distance))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
          <ShieldAlert size={14} /> Comisión por servicio
        </h2>
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          {profile?.commission_mode === "driver_risk"
            ? "La plataforma no cobra comisión. Este porcentaje se suma a tu envío sobre el subtotal de productos y se redondea hacia arriba."
            : "Este porcentaje se usará cuando la plataforma active el modo de comisión del repartidor. Se calcula sobre el subtotal y se redondea hacia arriba."}
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Porcentaje sobre el subtotal (%)
          </span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.5"
            inputMode="decimal"
            value={values.riskPct}
            onChange={(e) => update("riskPct", e.target.value)}
            className={`${inputClass} max-w-40`}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Ejemplo: en un pedido de $500 cobrarías {formatPrice(Math.ceil(riskPreview))} por servicio.
          </span>
        </label>
      </section>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default PricingPage;
