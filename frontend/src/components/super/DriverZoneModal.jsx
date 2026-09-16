import { useState } from "react";
import { Crosshair, X } from "lucide-react";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong";

const DriverZoneModal = ({ user, onConfirm, onClose }) => {
  const [lat, setLat] = useState(
    user.driver?.base_latitude ? String(Number(user.driver.base_latitude)) : ""
  );
  const [lng, setLng] = useState(
    user.driver?.base_longitude ? String(Number(user.driver.base_longitude)) : ""
  );
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Tu dispositivo no soporta geolocalización");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude));
        setLng(String(pos.coords.longitude));
        setGeoLoading(false);
      },
      () => {
        setGeoLoading(false);
        setError("No pudimos obtener la ubicación");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = () => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      setError("Ingresa coordenadas válidas");
      return;
    }
    onConfirm({ base_latitude: latitude, base_longitude: longitude });
  };

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center px-6">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Zona base del repartidor"
        className="relative w-full max-w-sm bg-ate-bg-card rounded-ate-lg p-5"
      >
        <div className="flex items-start justify-between mb-3">
          <h2 className="text-ate-md font-bold text-ate-text-primary m-0">Zona base del repartidor</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-ate-text-hint bg-transparent border-none cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mb-4">
          {(user.first_name || "")} {(user.last_name || "")} recibirá pedidos cerca de este punto.
        </p>

        <button
          type="button"
          onClick={useMyLocation}
          disabled={geoLoading}
          className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 mb-3 disabled:opacity-50"
        >
          <Crosshair size={14} /> {geoLoading ? "Ubicando…" : "Usar mi ubicación actual"}
        </button>

        <div className="flex gap-2 mb-4">
          <label className="flex-1">
            <span className="block text-ate-2xs text-ate-text-hint mb-1">Latitud</span>
            <input className={inputClass} value={lat} onChange={(e) => setLat(e.target.value)} placeholder="20.6597" />
          </label>
          <label className="flex-1">
            <span className="block text-ate-2xs text-ate-text-hint mb-1">Longitud</span>
            <input className={inputClass} value={lng} onChange={(e) => setLng(e.target.value)} placeholder="-103.3496" />
          </label>
        </div>

        {error && <p className="text-ate-xs text-ate-red m-0 mb-3">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold"
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
};

export default DriverZoneModal;
