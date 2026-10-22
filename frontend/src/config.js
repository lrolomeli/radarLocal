export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
export const APP_NAME = import.meta.env.VITE_APP_NAME || "Aytencargo";
export const BRAND_NAME = import.meta.env.VITE_BRAND_NAME || "Aytencargo";
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
export const ENABLE_GEOLOCATION = GOOGLE_MAPS_API_KEY.length > 0;
export const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP || "";

export const DEFAULT_LOCATION = { lat: 20.705, lng: -103.3281, label: "Estadio Jalisco" };

export const JALISCO_NAME = "Jalisco";
export const JALISCO_BOUNDS = { north: 22.75, south: 18.4, east: -101.5, west: -105.7 };

export const supportLink = () => {
  const digits = SUPPORT_WHATSAPP.replace(/\D/g, "");
  if (!digits) return null;
  const text = encodeURIComponent("Hola, necesito ayuda con Aytencargo.");
  return `https://wa.me/${digits}?text=${text}`;
};

const BRAND_HOSTS = (import.meta.env.VITE_BRAND_HOSTS || "aytencargo.com,www.aytencargo.com")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

export const DELIVERY_URL =
  import.meta.env.VITE_DELIVERY_URL ||
  (import.meta.env.PROD ? "https://delivery.aytencargo.com" : "");

export const isBrandHost = () => {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get("app") === "1") return false;
  if (params.get("brand") === "1") return true;

  const host = window.location.hostname.toLowerCase();
  const isLocal = host === "localhost" || host === "127.0.0.1" || /^[\d.]+$/.test(host);
  if (isLocal || host.endsWith(".local")) return false;

  return BRAND_HOSTS.includes(host);
};

export const deliveryLink = (path = "") => {
  if (DELIVERY_URL) return `${DELIVERY_URL}${path}`;
  return `/${path.replace(/^\//, "")}`;
};
