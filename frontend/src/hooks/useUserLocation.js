import { useCallback, useState } from "react";

const KEY = "ecd_location";

export const readStoredLocation = () => {
  try {
    const value = JSON.parse(localStorage.getItem(KEY));
    if (value && typeof value.lat === "number" && typeof value.lng === "number") return value;
    return null;
  } catch {
    return null;
  }
};

export const useUserLocation = () => {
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
            localStorage.setItem(KEY, JSON.stringify(loc));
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
    localStorage.removeItem(KEY);
    setLocation(null);
    setStatus("idle");
  }, []);

  return { location, status, request, clear };
};
