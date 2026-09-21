import { createContext, useCallback, useContext, useState } from "react";

const STORAGE_KEY = "ecd_location";

const LocationContext = createContext(null);

export const useLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used within LocationProvider");
  return ctx;
};

export const readStoredLocation = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (value && typeof value.lat === "number" && typeof value.lng === "number") return value;
    return null;
  } catch {
    return null;
  }
};

export const LocationProvider = ({ children }) => {
  const [location, setLocation] = useState(readStoredLocation);
  const [status, setStatus] = useState(readStoredLocation() ? "ready" : "idle");

  const request = useCallback(
    () =>
      new Promise((resolve) => {
        if (!navigator.geolocation) {
          setStatus("unsupported");
          resolve(null);
          return;
        }
        setStatus("requesting");
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
            setLocation(loc);
            setStatus("ready");
            resolve(loc);
          },
          () => {
            setStatus("denied");
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      }),
    []
  );

  const clear = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setLocation(null);
    setStatus("idle");
  }, []);

  return (
    <LocationContext.Provider value={{ location, status, request, clear }}>
      {children}
    </LocationContext.Provider>
  );
};
