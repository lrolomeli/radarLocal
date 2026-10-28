import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const StorePage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const published = business.active !== false;
  const publicationPending = published === false && Boolean(business.publication_requested_at);
  const [paused, setPaused] = useState(business.orders_paused === true);
  const [saving, setSaving] = useState(false);

  const initialDirect = {
    enabled: business.direct_sales_enabled === true,
    mode: business.direct_delivery_mode || "fixed",
    fixedFee: String(business.direct_delivery_fixed_fee ?? 0),
    blockMeters: String(business.direct_delivery_block_meters ?? 100),
    blockPrice: String(business.direct_delivery_block_price ?? 4),
    maxDistance:
      business.direct_delivery_max_distance_km === null ||
      business.direct_delivery_max_distance_km === undefined
        ? ""
        : String(business.direct_delivery_max_distance_km),
    estimate: business.direct_delivery_time_estimate || "",
  };
  const [directEnabled, setDirectEnabled] = useState(initialDirect.enabled);
  const [directMode, setDirectMode] = useState(initialDirect.mode);
  const [directFixedFee, setDirectFixedFee] = useState(initialDirect.fixedFee);
  const [directBlockMeters, setDirectBlockMeters] = useState(initialDirect.blockMeters);
  const [directBlockPrice, setDirectBlockPrice] = useState(initialDirect.blockPrice);
  const [directMaxDistance, setDirectMaxDistance] = useState(initialDirect.maxDistance);
  const [directEstimate, setDirectEstimate] = useState(initialDirect.estimate);
  const [savingDirect, setSavingDirect] = useState(false);
  const [baseline, setBaseline] = useState(initialDirect);

  const directValues = {
    enabled: directEnabled,
    mode: directMode,
    fixedFee: directFixedFee,
    blockMeters: directBlockMeters,
    blockPrice: directBlockPrice,
    maxDistance: directMaxDistance,
    estimate: directEstimate,
  };
  const hasChanges = JSON.stringify(directValues) !== JSON.stringify(baseline);

  const setActive = async (active) => {
    const nextPaused = !active;
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { orders_paused: nextPaused });
      setPaused(nextPaused);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push(
        nextPaused
          ? "Tienda pausada: no recibirá pedidos"
          : "Tienda activa: ya recibe pedidos",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const saveDirectSales = async () => {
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
    const parsedDirectMax = directMaxDistance === "" ? null : Number(directMaxDistance);
    if (
      parsedDirectMax !== null &&
      (!Number.isFinite(parsedDirectMax) || parsedDirectMax < 0 || parsedDirectMax > 999)
    ) {
      return push("El rango de entrega de la tienda debe estar entre 0 y 999 km", "error");
    }

    const applied = { ...directValues };
    setSavingDirect(true);
    try {
      await adminService.updateBusiness(business.id, {
        direct_sales_enabled: directEnabled,
        direct_delivery_mode: directMode,
        direct_delivery_fixed_fee: parsedFixedFee,
        direct_delivery_block_meters: parsedBlockMeters,
        direct_delivery_block_price: parsedBlockPrice,
        direct_delivery_max_distance_km: parsedDirectMax,
        direct_delivery_time_estimate: directEstimate,
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      setBaseline(applied);
      push("Venta directa actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSavingDirect(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Tienda</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              {paused
                ? "No acepta pedidos. Tus clientes la ven como cerrada."
                : "Acepta pedidos según tu horario."}
            </p>
          </div>
          <Toggle
            active={!paused}
            onToggle={setActive}
            disabled={saving || !published}
            label="Tienda activa"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
          Pausa tu tienda si sales de vacaciones o no puedes atender pedidos: sigue visible y
          volverá a recibir pedidos al reactivarla.
        </p>
      </div>

      {!published && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
          <EyeOff size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            {publicationPending
              ? "Tu tienda está en revisión. Cuando Aytencargo la publique aparecerá en la plataforma y podrá recibir pedidos."
              : "Tu tienda no está publicada: no aparece en la plataforma ni acepta pedidos. Solicita la activación desde el aviso superior."}
          </p>
        </div>
      )}

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
              Venta directa
            </h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              El cliente podrá elegir entre la entrega de Aytencargo o la entrega directa de la
              tienda. La tienda gestiona la entrega y la comisión baja a la tarifa de venta
              directa.
            </p>
          </div>
          <Toggle
            active={directEnabled}
            onToggle={setDirectEnabled}
            label="Venta directa activa"
          />
        </div>

        {directEnabled && (
          <>
            <div className="mt-4 mb-3">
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

      <ApplyChangesBar visible={hasChanges} saving={savingDirect} onApply={saveDirectSales} />
    </div>
  );
};

export default StorePage;
