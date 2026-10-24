import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const ShippingPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [range, setRange] = useState(business.delivery_max_distance_km ?? 0.5);
  const [estimate, setEstimate] = useState(business.delivery_time_estimate || "");
  const [directEnabled, setDirectEnabled] = useState(business.direct_sales_enabled === true);
  const [directMode, setDirectMode] = useState(business.direct_delivery_mode || "fixed");
  const [directFixedFee, setDirectFixedFee] = useState(
    String(business.direct_delivery_fixed_fee ?? 0)
  );
  const [directBlockMeters, setDirectBlockMeters] = useState(
    String(business.direct_delivery_block_meters ?? 100)
  );
  const [directBlockPrice, setDirectBlockPrice] = useState(
    String(business.direct_delivery_block_price ?? 4)
  );
  const [directMaxDistance, setDirectMaxDistance] = useState(
    business.direct_delivery_max_distance_km === null ||
      business.direct_delivery_max_distance_km === undefined
      ? ""
      : String(business.direct_delivery_max_distance_km)
  );
  const [directEstimate, setDirectEstimate] = useState(
    business.direct_delivery_time_estimate || ""
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const parsedFixedFee = Number(directFixedFee);
    if (!Number.isFinite(parsedFixedFee) || parsedFixedFee < 0 || parsedFixedFee > 10000) {
      return push("La tarifa fija de la tienda debe estar entre 0 y 10000", "error");
    }
    const parsedBlockMeters = Number(directBlockMeters);
    if (
      !Number.isInteger(parsedBlockMeters) ||
      parsedBlockMeters < 1 ||
      parsedBlockMeters > 10000
    ) {
      return push("El tamaño del bloque de la tienda debe ser un entero entre 1 y 10000", "error");
    }
    const parsedBlockPrice = Number(directBlockPrice);
    if (!Number.isFinite(parsedBlockPrice) || parsedBlockPrice < 0 || parsedBlockPrice > 10000) {
      return push("El precio del bloque de la tienda debe estar entre 0 y 10000", "error");
    }
    const parsedDirectMax =
      directMaxDistance === "" ? null : Number(directMaxDistance);
    if (
      parsedDirectMax !== null &&
      (!Number.isFinite(parsedDirectMax) || parsedDirectMax < 0 || parsedDirectMax > 999)
    ) {
      return push("El rango de entrega de la tienda debe estar entre 0 y 999 km", "error");
    }

    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, {
        delivery_max_distance_km: range,
        delivery_time_estimate: estimate,
        direct_sales_enabled: directEnabled,
        direct_delivery_mode: directMode,
        direct_delivery_fixed_fee: parsedFixedFee,
        direct_delivery_block_meters: parsedBlockMeters,
        direct_delivery_block_price: parsedBlockPrice,
        direct_delivery_max_distance_km: parsedDirectMax,
        direct_delivery_time_estimate: directEstimate,
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push("Envío actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Rango de entrega Aytencargo (km)
          </span>
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.1"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Distancia máxima desde el negocio hasta la dirección del cliente cuando entrega
            Aytencargo.
          </span>
        </label>
      </div>

      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Tiempo de entrega estimado
          </span>
          <input
            className={inputClass}
            type="text"
            maxLength={120}
            value={estimate}
            onChange={(e) => setEstimate(e.target.value)}
            placeholder="Ej. 30-45 min o puede tardar más de lo habitual"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Se muestra a tus clientes al pedir para avisarles que la entrega puede tardar.
          </span>
        </label>
      </div>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
              Venta directa de la tienda
            </h2>
            <p className="text-ate-2xs text-ate-text-hint mt-1 mb-0">
              Si la activas, el cliente podrá elegir al finalizar el pedido entre la entrega de Aytencargo
              o la entrega directa de la tienda. La tienda gestiona la entrega fuera de
              Aytencargo y la comisión de servicio baja a la tarifa de venta directa.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 shrink-0">
            <input
              type="checkbox"
              checked={directEnabled}
              onChange={(e) => setDirectEnabled(e.target.checked)}
              className="h-5 w-5 accent-ate-black"
            />
            <span className="text-ate-xs font-semibold text-ate-text-primary">Activa</span>
          </label>
        </div>

        {directEnabled && (
          <>
            <div className="mb-3">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                Forma de cobrar el envío
              </span>
              <div className="flex gap-2">
                {[
                  { value: "fixed", label: "Monto fijo" },
                  { value: "blocks", label: "Bloques de distancia" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDirectMode(option.value)}
                    className={`px-3 py-2 rounded-ate-pill text-ate-2xs font-semibold border ${
                      directMode === option.value
                        ? "bg-ate-ink text-white border-ate-black"
                        : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {directMode === "fixed" ? (
              <label className="block mb-3">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Precio de envío ($)
                </span>
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="10000"
                  step="0.5"
                  inputMode="decimal"
                  value={directFixedFee}
                  onChange={(e) => setDirectFixedFee(e.target.value)}
                />
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-3 mb-3">
                <label className="block">
                  <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                    Tamaño del bloque (m)
                  </span>
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="10000"
                    step="1"
                    inputMode="numeric"
                    value={directBlockMeters}
                    onChange={(e) => setDirectBlockMeters(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                    Precio por bloque ($)
                  </span>
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    max="10000"
                    step="0.5"
                    inputMode="decimal"
                    value={directBlockPrice}
                    onChange={(e) => setDirectBlockPrice(e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Rango de entrega (km)
                </span>
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="999"
                  step="0.1"
                  inputMode="decimal"
                  value={directMaxDistance}
                  onChange={(e) => setDirectMaxDistance(e.target.value)}
                  placeholder={`${business.delivery_max_distance_km ?? 0.5}`}
                />
                <span className="block text-ate-2xs text-ate-text-hint mt-1">
                  Vacío = usa el rango de Aytencargo.
                </span>
              </label>
              <label className="block">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Tiempo estimado
                </span>
                <input
                  className={inputClass}
                  type="text"
                  maxLength={120}
                  value={directEstimate}
                  onChange={(e) => setDirectEstimate(e.target.value)}
                  placeholder="Ej. 20-30 min"
                />
              </label>
            </div>
          </>
        )}
      </section>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
};

export default ShippingPage;
