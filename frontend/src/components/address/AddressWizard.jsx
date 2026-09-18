import { useEffect, useState, lazy, Suspense } from "react";
import { X } from "lucide-react";
import AddressFields from "../../shared/AddressFields.jsx";
import AddressSearch from "../../shared/AddressSearch.jsx";
import { addressService } from "../../services/addressService.js";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const EMPTY = { label: "Casa", street: "", ext_num: "", int_num: "", colonia: "", city: "", zip: "", notes: "" };

const AddressWizard = ({ open, address, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(1);
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoProcessing, setGeoProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEditing = Boolean(address?.id);

  useEffect(() => {
    if (!open) return;
    if (address) {
      setForm({ ...EMPTY, ...address });
      setMapCenter(
        address.latitude && address.longitude
          ? [Number(address.latitude), Number(address.longitude)]
          : null
      );
    } else {
      setForm(EMPTY);
      setMapCenter(null);
    }
    setStep(1);
    setColonias([]);
    setError("");
    setSaving(false);
  }, [open, address]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const lookupZipCode = async (cp) => {
    if (!/^\d{5}$/.test(cp || "")) return;
    setCpLoading(true);
    setError("");
    try {
      const res = await addressService.lookupCp(cp);
      const postcodes = res?.data?.postcodes || [];
      if (!postcodes.length) throw new Error("no postcodes");
      const first = postcodes[0];
      setForm((prev) => ({
        ...prev,
        city: first.d_ciudad || first.d_mnpio || prev.city,
        colonia: "",
      }));
      const names = [...new Set(postcodes.map((p) => p.d_asenta).filter(Boolean))];
      setColonias(names);
      if (names.length === 1) setForm((prev) => ({ ...prev, colonia: names[0] }));
    } catch {
      setColonias([]);
      setError("Código postal no encontrado");
    } finally {
      setCpLoading(false);
    }
  };

  const handleSearchSelect = (fields) => {
    setForm((prev) => ({ ...prev, ...fields }));
    if (fields.latitude && fields.longitude) setMapCenter([fields.latitude, fields.longitude]);
  };

  const useGeoLocation = () => {
    if (!navigator.geolocation) {
      setError("Tu navegador no soporta geolocalización");
      return;
    }
    setGeoLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((prev) => ({ ...prev, latitude, longitude }));
        setMapCenter([latitude, longitude]);
        setGeoLoading(false);
      },
      (err) => {
        setError(err.code === 1 ? "Permiso de ubicación denegado" : "No se pudo obtener tu ubicación");
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = { ...form };
      delete payload.id;
      delete payload.user_id;
      delete payload.is_active;
      delete payload.created_at;
      const saved = isEditing
        ? await addressService.update(address.id, payload)
        : await addressService.create(payload);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const canContinue = Boolean(form.street?.trim() && form.ext_num?.trim());

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? "Editar dirección" : "Nueva dirección"}
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col shadow-ate-modal"
      >
        <div className="shrink-0 px-5 pt-5 flex items-center justify-between">
          <h2 className="m-0 text-ate-base font-bold text-ate-text-primary">
            {isEditing ? "Editar dirección" : "Nueva dirección"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="bg-transparent border-none text-ate-text-secondary cursor-pointer p-1 select-none"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex items-center gap-2 px-5 py-3">
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
              step >= 1 ? "bg-ate-black text-ate-white" : "bg-ate-bg-badge text-ate-text-hint"
            }`}
          >
            1
          </div>
          <div className="flex-1 h-px bg-ate-border" />
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
              step >= 2 ? "bg-ate-black text-ate-white" : "bg-ate-bg-badge text-ate-text-hint"
            }`}
          >
            2
          </div>
        </div>

        {step === 1 && (
          <>
            <div className="overflow-y-auto px-5 py-2 flex flex-col gap-3">
              <AddressSearch onSelect={handleSearchSelect} />
              <AddressFields
                values={form}
                onChange={handleChange}
                colonias={colonias}
                cpLoading={cpLoading}
                onLookupZip={lookupZipCode}
                onSelectColonia={(name) => handleChange("colonia", name)}
                compact
              />
              {error && <p className="text-ate-sm text-ate-red m-0">{error}</p>}
            </div>
            <div className="shrink-0 p-5">
              <button
                type="button"
                onClick={() => {
                  setGeoProcessing(true);
                  setStep(2);
                }}
                disabled={!canContinue}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50 disabled:cursor-default"
              >
                Continuar →
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="overflow-y-auto px-5 py-2">
              <Suspense
                fallback={<div className="bg-ate-bg-card border border-ate-border rounded-ate-lg h-[300px] animate-pulse" />}
              >
                <MapSection
                  values={form}
                  onChange={handleChange}
                  mapCenter={mapCenter}
                  onMapCenterChange={setMapCenter}
                  onUseGeoLocation={useGeoLocation}
                  geoLoading={geoLoading}
                  onError={setError}
                  geoProcessing={geoProcessing}
                  onGeocoded={(status) => {
                    setGeoProcessing(false);
                    if (status === "found") setError("");
                  }}
                />
              </Suspense>
              {error && <p className="text-ate-sm text-ate-red mt-3">{error}</p>}
            </div>
            <div className="shrink-0 p-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar dirección"}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full py-2 bg-transparent border-none text-ate-xs text-ate-text-hint cursor-pointer select-none"
              >
                ← Volver a dirección
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AddressWizard;