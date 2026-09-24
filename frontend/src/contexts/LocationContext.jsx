import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import LocationPromptModal from "../components/location/LocationPromptModal.jsx";
import { SESSION_RESET_EVENT } from "../services/session.js";

const STORAGE_KEY = "ecd_location";

const LocationContext = createContext(null);

export const useLocation = () => {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used within LocationProvider");
  return ctx;
};

const normalizeStored = (value) => {
  if (!value || typeof value.lat !== "number" || typeof value.lng !== "number") return null;
  return { lat: value.lat, lng: value.lng, source: value.source || "gps" };
};

export const readStoredLocation = () => {
  try {
    return normalizeStored(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return null;
  }
};

const persist = (loc) => {
  if (!loc) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
};

export const LocationProvider = ({ children }) => {
  const [location, setLocationState] = useState(readStoredLocation);
  const [status, setStatus] = useState(readStoredLocation() ? "ready" : "idle");
  const [promptOpen, setPromptOpen] = useState(false);
  const resolverRef = useRef(null);

  useEffect(() => {
    const onReset = () => {
      setLocationState(null);
      setStatus("idle");
    };
    window.addEventListener(SESSION_RESET_EVENT, onReset);
    return () => window.removeEventListener(SESSION_RESET_EVENT, onReset);
  }, []);

  const setLocation = useCallback((loc, source = "gps") => {
    const next = loc ? { lat: Number(loc.lat), lng: Number(loc.lng), source } : null;
    persist(next);
    setLocationState(next);
    setStatus(next ? "ready" : "idle");
    return next;
  }, []);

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
            resolve(setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }, "gps"));
          },
          () => {
            setStatus("denied");
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      }),
    [setLocation]
  );

  const getCurrentPosition = useCallback(
    () =>
      new Promise((resolve) => {
        if (!navigator.geolocation) {
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
      }),
    []
  );

  const prompt = useCallback(() => {
    if (resolverRef.current) {
      const previous = resolverRef.current;
      resolverRef.current = null;
      previous(null);
    }
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setPromptOpen(true);
    });
  }, []);

  const finishPrompt = useCallback(
    (loc, source) => {
      const next = loc ? setLocation(loc, source) : null;
      setPromptOpen(false);
      const resolve = resolverRef.current;
      resolverRef.current = null;
      resolve?.(next);
    },
    [setLocation]
  );

  const clear = useCallback(() => {
    persist(null);
    setLocationState(null);
    setStatus("idle");
  }, []);

  const cancelPrompt = useCallback(() => finishPrompt(null, null), [finishPrompt]);

  return (
    <LocationContext.Provider value={{ location, status, request, prompt, getCurrentPosition, clear }}>
      {children}
      <LocationPromptModal
        open={promptOpen}
        status={status}
        initialLocation={location}
        onUseGps={request}
        onResolve={finishPrompt}
        onCancel={cancelPrompt}
      />
    </LocationContext.Provider>
  );
};
