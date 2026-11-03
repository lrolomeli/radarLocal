export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
export const APP_NAME = import.meta.env.VITE_APP_NAME || "Aytencargo";
export const BRAND_NAME = import.meta.env.VITE_BRAND_NAME || "Aytencargo";
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
export const HAS_GOOGLE_MAPS = Boolean(
  GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.startsWith("CHANGE_ME")
);
export const ENABLE_GEOLOCATION = HAS_GOOGLE_MAPS;
export const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP || "";

export const OFFICIAL_WHATSAPP = import.meta.env.VITE_OFFICIAL_WHATSAPP || "523328923965";

export const DEFAULT_LOCATION = { lat: 20.705, lng: -103.3281, label: "Estadio Jalisco" };
export const MAP_FOCUS_RADIUS_KM = 0.5;

export const JALISCO_NAME = "Jalisco";
export const JALISCO_BOUNDS = { north: 22.75, south: 18.4, east: -101.5, west: -105.7 };

export const supportLink = (message = "Hola, necesito ayuda con Aytencargo.") => {
  const digits = SUPPORT_WHATSAPP.replace(/\D/g, "");
  if (!digits) return null;
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
};

export const catalogRequestLink = (businessName = "") => {
  const name = String(businessName).trim();
  const text = name
    ? `Hola, no encontré un producto en el catálogo de ${name}. ¿Me ayudan a pedirlo?`
    : "Hola, no encontré un producto en el catálogo. ¿Me ayudan a pedirlo?";
  return supportLink(text) || officialWhatsAppLink(text);
};

export const businessRequestLink = () =>
  supportLink(
    "Hola, quiero ordenar de un negocio que no aparece en la app. ¿Está dentro de su rango de cobertura?"
  );

export const officialWhatsAppLink = (
  message = "Hola, quiero confirmar una solicitud de pedido."
) => {
  let digits = OFFICIAL_WHATSAPP.replace(/\D/g, "");
  if (digits.length === 10) digits = `52${digits}`;
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
};

export const officialWhatsAppDisplay = () => {
  const digits = OFFICIAL_WHATSAPP.replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return OFFICIAL_WHATSAPP;
  return `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`;
};
