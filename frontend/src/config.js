export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
export const APP_NAME = import.meta.env.VITE_APP_NAME || "Ay! Te Encargo Delivery";
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
export const ENABLE_GEOLOCATION = GOOGLE_MAPS_API_KEY.length > 0;