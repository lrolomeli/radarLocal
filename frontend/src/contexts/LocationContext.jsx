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

const geoDebugEnabled = () => {
  if (typeof window === "undefined") return false;
  if (import.meta.env.DEV) return true;
  try {
    return new URLSearchParams(window.location.search).get("geoDebug") === "1";
  } catch {
    return false;
  }
};

const logGeoDiagnostics = (scope, error) => {
  if (!geoDebugEnabled()) return;
  console.warn(`[geo:${scope}]`, {
    code: error?.code ?? null,
    message: error?.message || "(sin mensaje)",
    secure: window.isSecureContext,
    protocol: window.location.protocol,
    host: window.location.host,
    standalone: Boolean(window.navigator.standalone),
  });
  navigator.permissions
    ?.query?.({ name: "geolocation" })
    .then((result) => console.warn(`[geo:${scope}] permission`, result.state))
    .catch(() => {});
};

const toErrorInfo = (error) => ({
  code: error?.code ?? null,
  message: error?.message || "",
});

export const LocationProvider = ({ children }) => {
  const [location, setLocationState] = useState(readStoredLocation);
  const [status, setStatus] = useState(readStoredLocation() ? "ready" : "idle");
  const [promptOpen, setPromptOpen] = useState(false);
  const resolverRef = useRef(null);
  const lastErrorRef = useRef(null);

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
            lastErrorRef.current = null;
            resolve(setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }, "gps"));
          },
          (err) => {
            logGeoDiagnostics("request", err);
            lastErrorRef.current = toErrorInfo(err);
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
          (err) => {
            logGeoDiagnostics("verify", err);
            lastErrorRef.current = toErrorInfo(err);
            resolve(null);
          },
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

  const getLastError = useCallback(() => lastErrorRef.current, []);

  return (
    <LocationContext.Provider
      value={{ location, status, request, prompt, getCurrentPosition, clear, getLastError }}
    >
      {children}
      <LocationPromptModal
        open={promptOpen}
        status={status}
        initialLocation={location}
        onUseGps={request}
        onResolve={finishPrompt}
        onCancel={cancelPrompt}
        onLastError={getLastError}
      />
    </LocationContext.Provider>
  );
};
