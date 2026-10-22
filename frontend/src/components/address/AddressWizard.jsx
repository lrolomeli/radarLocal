import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { Crosshair, MapPin, X } from "lucide-react";
import AddressFields from "../../shared/AddressFields.jsx";
import AddressSearch from "../../shared/AddressSearch.jsx";
import GeoPermissionHelp from "../location/GeoPermissionHelp.jsx";
import { addressService } from "../../services/addressService.js";
import { WIZARD_ADDRESS_FIELDS } from "../../utils/addressFields.js";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const EMPTY = {
  label: "Casa",
  street: "",
  ext_num: "",
  int_num: "",
  colonia: "",
  city: "",
  zip: "",
  notes: "",
};

const STEPS = ["Ubicación", "Domicilio", "Mapa"];

const AddressWizard = ({
  open,
  address,
  onClose,
  onSaved,
  initialCoords = null,
  initialError = "",
  initialLocationErrorCode = null,
}) => {
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(1);
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoProcessing, setGeoProcessing] = useState(false);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [locationErrorCode, setLocationErrorCode] = useState(null);
  const reverseRequestRef = useRef(0);
  const reverseTimerRef = useRef(null);

  const isEditing = Boolean(address?.id);
  const hasPin =
    form.latitude !== undefined &&
    form.latitude !== null &&
    form.latitude !== "" &&
    form.longitude !== undefined &&
    form.longitude !== null &&
    form.longitude !== "" &&
    Number.isFinite(Number(form.latitude)) &&
    Number.isFinite(Number(form.longitude));

  useEffect(() => {
    if (!open) return;
    reverseRequestRef.current += 1;
    clearTimeout(reverseTimerRef.current);
    setReverseLoading(false);

    const seeded =
      initialCoords &&
      Number.isFinite(Number(initialCoords.latitude)) &&
      Number.isFinite(Number(initialCoords.longitude))
        ? {
            latitude: Number(initialCoords.latitude),
            longitude: Number(initialCoords.longitude),
          }
        : null;

    if (address) {
      const base = { ...EMPTY, ...address };
      if (seeded) {
        base.latitude = seeded.latitude;
        base.longitude = seeded.longitude;
      }
      setForm(base);
      setMapCenter(
        seeded
          ? [seeded.latitude, seeded.longitude]
          : address.latitude && address.longitude
            ? [Number(address.latitude), Number(address.longitude)]
            : null
      );
      setStep(2);
      if (seeded) reverseGeocode(seeded.latitude, seeded.longitude);
    } else if (seeded) {
      setForm({ ...EMPTY, latitude: seeded.latitude, longitude: seeded.longitude });
      setMapCenter([seeded.latitude, seeded.longitude]);
      setStep(2);
      reverseGeocode(seeded.latitude, seeded.longitude);
    } else {
      setForm(EMPTY);
      setMapCenter(null);
      setStep(1);
    }
    setColonias([]);
    setError(initialError || "");
    setLocationErrorCode(initialLocationErrorCode ?? null);
    setSaving(false);
    setGeoProcessing(false);
  }, [open, address, initialCoords, initialError, initialLocationErrorCode]);

  useEffect(() => {
    return () => clearTimeout(reverseTimerRef.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || step !== 3 || hasPin) return;
    if (!form.street?.trim() || !form.ext_num?.trim()) return;
    setGeoProcessing(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (!open) return null;

  const handleChange = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "zip" ? { colonia: "" } : {}),
    }));
  };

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
      }));
      const names = [...new Set(postcodes.map((p) => p.d_asenta).filter(Boolean))];
      setColonias(names);
      if (names.length === 1) {
        setForm((prev) => ({ ...prev, colonia: prev.colonia || names[0] }));
      }
    } catch {
      setColonias([]);
      setError("Código postal no encontrado");
    } finally {
      setCpLoading(false);
    }
  };

  const reverseGeocode = async (latitude, longitude) => {
    const requestId = ++reverseRequestRef.current;
    setReverseLoading(true);
    setError("");
    try {
      const result = await addressService.reverseGeocode(latitude, longitude);
      if (requestId !== reverseRequestRef.current) return;
      const found = result.address || {};
      setForm((prev) => ({
        ...prev,
        street: found.street || prev.street,
        ext_num: found.ext_num || prev.ext_num,
        zip: found.zip || prev.zip,
        colonia: found.colonia || prev.colonia,
        city: found.city || prev.city,
        latitude,
        longitude,
      }));
    } catch (err) {
      if (requestId !== reverseRequestRef.current) return;
      setError(
        err?.status === 404
          ? "No pudimos detectar tu dirección. Completa los campos manualmente."
          : "No pudimos obtener tu dirección. Complétala manualmente."
      );
    } finally {
      if (requestId === reverseRequestRef.current) setReverseLoading(false);
    }
  };

  const handleSearchSelect = (fields) => {
    setForm((prev) => {
      const next = { ...prev };
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && value !== null && value !== "") next[key] = value;
      }
      return next;
    });
    if (fields.latitude && fields.longitude) {
      setMapCenter([fields.latitude, fields.longitude]);
    }
  };

  const requestGeoLocation = (keepStep = false) => {
    if (!navigator.geolocation) {
      setError("Tu navegador no soporta geolocalización");
      return;
    }
    setGeoLoading(true);
    setError("");
    setLocationErrorCode(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((prev) => ({ ...prev, latitude, longitude }));
        setMapCenter([latitude, longitude]);
        setGeoLoading(false);
        if (!keepStep) setStep(2);
        reverseGeocode(latitude, longitude);
      },
      (err) => {
        setLocationErrorCode(err.code);
        setError(
          err.code === 1
            ? "Tu ubicación está bloqueada en este dispositivo. Actívala con estos pasos o escribe tu dirección manualmente."
            : "No se pudo obtener tu ubicación. Escribe tu dirección manualmente."
        );
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePinChange = (latitude, longitude) => {
    setForm((prev) => ({ ...prev, latitude, longitude }));
    clearTimeout(reverseTimerRef.current);
    reverseTimerRef.current = setTimeout(() => reverseGeocode(latitude, longitude), 500);
  };

  const placePinAtCenter = () => {
    if (!mapCenter) return;
    const [latitude, longitude] = mapCenter.map(Number);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return;
    handlePinChange(latitude, longitude);
  };

  const handleSave = async () => {
    if (!form.street?.trim() || !form.ext_num?.trim()) {
      setError("Completa la calle y el número exterior.");
      return;
    }
    if (!hasPin) {
      setError("Coloca el pin en el mapa para guardar tu domicilio.");
      return;
    }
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

  const canContinueAddress = Boolean(form.street?.trim() && form.ext_num?.trim());

  const stepDot = (number, label) => {
    const active = step >= number;
    return (
      <div className="flex items-center gap-1.5">
        <div
          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
            active ? "bg-ate-black text-ate-white" : "bg-ate-bg-badge text-ate-text-hint"
          }`}
        >
          {number}
        </div>
        <span
          className={`text-ate-2xs font-semibold ${
            active ? "text-ate-text-primary" : "text-ate-text-hint"
          }`}
        >
          {label}
        </span>
      </div>
    );
  };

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

        <div className="flex items-center gap-2 px-5 py-3 overflow-x-auto">
          {STEPS.map((label, index) => (
            <div key={label} className="flex items-center gap-2">
              {index > 0 && <div className="w-4 h-px bg-ate-border" />}
              {stepDot(index + 1, label)}
            </div>
          ))}
        </div>

        {step === 1 && (
          <>
            <div className="overflow-y-auto px-5 py-2 flex flex-col gap-3">
              <p className="text-ate-sm text-ate-text-secondary m-0">
                Primero dinos dónde está tu domicilio. Si usas tu ubicación, intentaremos completar
                la dirección automáticamente.
              </p>
              <button
                type="button"
                onClick={() => requestGeoLocation(false)}
                disabled={geoLoading}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Crosshair size={17} />
                {geoLoading ? "Obteniendo ubicación…" : "Usar mi ubicación"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(2);
                }}
                className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <MapPin size={17} />
                Escribir mi dirección manualmente
              </button>
              {error && <p className="text-ate-sm text-ate-red m-0">{error}</p>}
              {locationErrorCode === 1 && <GeoPermissionHelp />}
            </div>
            <div className="shrink-0 p-5 flex flex-col gap-2">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full py-2 bg-transparent border-none text-ate-xs text-ate-text-hint cursor-pointer select-none"
                >
                  ← Volver a la dirección
                </button>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="overflow-y-auto px-5 py-2 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-ate-sm text-ate-text-secondary m-0">
                  {hasPin
                    ? "Revisa y ajusta tu domicilio. Puedes editar todos los campos."
                    : "Escribe tu calle, número y código postal. Después elegirás la colonia."}
                </p>
                {hasPin && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="shrink-0 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer"
                  >
                    Cambiar ubicación
                  </button>
                )}
              </div>
              {reverseLoading && (
                <div className="rounded-ate-lg border border-ate-border bg-ate-bg-badge px-3 py-2 text-ate-xs text-ate-text-hint">
                  Buscando tu dirección…
                </div>
              )}
              <AddressFields
                values={form}
                onChange={handleChange}
                colonias={colonias}
                cpLoading={cpLoading}
                onLookupZip={lookupZipCode}
                onSelectColonia={(name) => handleChange("colonia", name)}
                fields={WIZARD_ADDRESS_FIELDS}
                compact
                renderStreet={
                  <AddressSearch
                    value={form.street}
                    onInputChange={(value) => handleChange("street", value)}
                    onSelect={handleSearchSelect}
                    placeholder="Ej. Av. Revolución 123"
                  />
                }
              />
              {error && <p className="text-ate-sm text-ate-red m-0">{error}</p>}
            </div>
            <div className="shrink-0 p-5 flex flex-col gap-2">
              {hasPin && canContinueAddress ? (
                <>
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
                    onClick={() => {
                      setError("");
                      setStep(3);
                    }}
                    className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
                  >
                    Ajustar el pin en el mapa
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(3);
                  }}
                  disabled={!canContinueAddress}
                  className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50 disabled:cursor-default"
                >
                  Continuar al mapa →
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full py-2 bg-transparent border-none text-ate-xs text-ate-text-hint cursor-pointer select-none"
              >
                ← Volver a ubicación
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="overflow-y-auto px-5 py-2">
              <Suspense
                fallback={
                  <div className="bg-ate-bg-card border border-ate-border rounded-ate-lg h-[300px] animate-pulse" />
                }
              >
                <MapSection
                  values={form}
                  onChange={handleChange}
                  mapCenter={mapCenter}
                  onMapCenterChange={setMapCenter}
                  onUseGeoLocation={() => requestGeoLocation(true)}
                  geoLoading={geoLoading}
                  onError={setError}
                  geoProcessing={geoProcessing}
                  geocodeSetsValues={false}
                  onPinChange={handlePinChange}
                  onGeocoded={() => setGeoProcessing(false)}
                  compact
                />
              </Suspense>

              <div className="mt-3 rounded-ate-lg border border-ate-border bg-ate-bg-badge p-3">
                {hasPin ? (
                  <p className="text-ate-2xs text-ate-text-secondary m-0">
                    ✓ Pin colocado. Mueve el mapa si necesitas ajustarlo.
                  </p>
                ) : (
                  <>
                    <p className="text-ate-2xs text-ate-text-secondary m-0 mb-2">
                      Mueve el mapa hasta tu domicilio y coloca el pin para continuar.
                    </p>
                    <button
                      type="button"
                      onClick={placePinAtCenter}
                      className="w-full rounded-ate-md bg-ate-black text-white text-ate-xs font-semibold py-2.5"
                    >
                      Colocar pin aquí
                    </button>
                  </>
                )}
                {form.street && (
                  <p className="text-ate-2xs text-ate-text-hint m-0 mt-2">
                    {[form.street, form.ext_num, form.colonia, form.city, form.zip]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
              </div>
              {error && <p className="text-ate-sm text-ate-red mt-3">{error}</p>}
            </div>
            <div className="shrink-0 p-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !hasPin}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar dirección"}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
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
