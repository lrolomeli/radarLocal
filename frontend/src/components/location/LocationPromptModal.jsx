import { useEffect, useState, lazy, Suspense } from "react";
import { Crosshair, MapPin, MapPinned, ChevronRight, ChevronLeft, X } from "lucide-react";
import { DEFAULT_LOCATION } from "../../config.js";
import GeoPermissionHelp from "./GeoPermissionHelp.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const OptionCard = ({ icon: Icon, title, subtitle, onClick, disabled, trailing }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="w-full text-left rounded-ate-lg border border-ate-border bg-ate-bg-card p-4 flex items-center gap-3 ue-touch-target disabled:opacity-60"
  >
    <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary">
      <Icon size={18} />
    </span>
    <span className="flex-1 min-w-0">
      <span className="block text-ate-sm font-semibold text-ate-text-primary">{title}</span>
      <span className="block text-ate-2xs text-ate-text-hint">{subtitle}</span>
    </span>
    {trailing ?? <ChevronRight size={16} className="text-ate-text-hint shrink-0" />}
  </button>
);

const LocationPromptModal = ({ open, status, initialLocation, onUseGps, onResolve, onCancel, onLastError }) => {
  const [step, setStep] = useState("options");
  const [point, setPoint] = useState({ latitude: DEFAULT_LOCATION.lat, longitude: DEFAULT_LOCATION.lng });
  const [mapCenter, setMapCenter] = useState([DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lng]);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState(null);

  useEffect(() => {
    if (!open) return;
    setStep("options");
    setError("");
    setErrorCode(null);
    const base = initialLocation || DEFAULT_LOCATION;
    setPoint({ latitude: base.lat, longitude: base.longitude ?? base.lng });
    setMapCenter([base.lat, base.lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && onCancel?.();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onCancel]);

  if (!open) return null;

  const requesting = status === "requesting";

  const handleGps = async () => {
    setError("");
    setErrorCode(null);
    const loc = await onUseGps();
    if (loc) {
      onResolve(loc, "gps");
    } else {
      const code = onLastError?.()?.code ?? null;
      setErrorCode(code);
      setError(
        code === 1
          ? "Tu ubicación está bloqueada en este dispositivo. Actívala con estos pasos:"
          : "No pudimos obtener tu ubicación. Elige un punto en el mapa o usa la ubicación por defecto."
      );
    }
  };

  const handleConfirmMap = () => {
    const lat = Number(point.latitude);
    const lng = Number(point.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    onResolve({ lat, lng }, "map");
  };

  const handlePointChange = (key, value) => setPoint((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Elige tu ubicación"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col shadow-ate-modal animate-fade-slide-up"
      >
        <div className="shrink-0 px-5 pt-5 flex items-center justify-between">
          <h2 className="m-0 text-ate-base font-bold text-ate-text-primary">
            {step === "options" ? "¿Dónde quieres ordenar?" : "Elige un punto en el mapa"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="bg-transparent border-none text-ate-text-secondary cursor-pointer p-1 select-none"
          >
            <X size={20} />
          </button>
        </div>

        {step === "options" ? (
          <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">
            <p className="text-ate-sm text-ate-text-secondary m-0 mb-1">
              Usa tu ubicación para mostrarte los negocios y productos más cercanos.
            </p>

            <OptionCard
              icon={Crosshair}
              title="Usar mi ubicación"
              subtitle="Te mostraremos los negocios más cercanos a ti."
              onClick={handleGps}
              disabled={requesting}
              trailing={
                requesting ? (
                  <span className="inline-block w-4 h-4 shrink-0 border-2 border-ate-text-hint border-t-transparent rounded-full animate-spin" />
                ) : undefined
              }
            />
            <OptionCard
              icon={MapPin}
              title="Elegir un punto en el mapa"
              subtitle="Mueve el mapa y marca dónde quieres recibir tu pedido."
              onClick={() => setStep("map")}
            />
            <OptionCard
              icon={MapPinned}
              title="Usar ubicación por defecto"
              subtitle={`Usaremos ${DEFAULT_LOCATION.label}. Agrega tu ubicación real cuando puedas.`}
              onClick={() =>
                onResolve({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng }, "default")
              }
            />

            {error && <p className="text-ate-xs text-ate-red m-0 mt-1">{error}</p>}
            {errorCode === 1 && <GeoPermissionHelp />}
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-2">
              <Suspense
                fallback={
                  <div className="bg-ate-bg-card border border-ate-border rounded-ate-lg h-[300px] animate-pulse" />
                }
              >
                <MapSection
                  values={point}
                  onChange={handlePointChange}
                  mapCenter={mapCenter}
                  onMapCenterChange={setMapCenter}
                  compact
                />
              </Suspense>
              <p className="text-ate-2xs text-ate-text-hint mt-3 mb-0">
                Usaremos esta ubicación para ordenar. Agrega tu ubicación real cuando puedas.
              </p>
            </div>
            <div className="shrink-0 p-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmMap}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold"
              >
                Usar esta ubicación
              </button>
              <button
                type="button"
                onClick={() => setStep("options")}
                className="w-full py-2 bg-transparent border-none text-ate-xs text-ate-text-hint cursor-pointer select-none inline-flex items-center justify-center gap-1"
              >
                <ChevronLeft size={14} /> Volver a las opciones
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default LocationPromptModal;
