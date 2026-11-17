import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useCart } from "./CartContext.jsx";
import { SESSION_RESET_EVENT } from "../services/session.js";

const STORAGE_KEY = "ecd_checkout_draft";

const emptyDraft = (businessId = null) => ({
  businessId,
  addressId: null,
  channel: "pickup",
  driverMode: null,
  driverId: null,
  driver: null,
});

const read = () => {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (!value || typeof value !== "object") return null;
    return { ...emptyDraft(value.businessId ?? null), ...value };
  } catch {
    return null;
  }
};

const driverSnapshot = (driver) => ({
  id: driver.id,
  first_name: driver.first_name || null,
  last_name: driver.last_name || null,
  level: Number(driver.level) || 0,
  rating_average: driver.rating_average ?? null,
  rating_count: Number(driver.rating_count) || 0,
  delivery_fee: Number(driver.delivery_fee) || 0,
  distance_to_store_km: driver.distance_to_store_km,
  distance_to_customer_km: driver.distance_to_customer_km,
});

const CheckoutDraftContext = createContext(null);

export const useCheckoutDraft = () => {
  const ctx = useContext(CheckoutDraftContext);
  if (!ctx) throw new Error("useCheckoutDraft must be used within CheckoutDraftProvider");
  return ctx;
};

export const CheckoutDraftProvider = ({ children }) => {
  const { business, items } = useCart();
  const businessId = business?.id ?? null;
  const [draft, setDraft] = useState(() => read() || emptyDraft());

  useEffect(() => {
    setDraft((prev) => {
      if (!businessId || !items.length) {
        return prev.businessId === null ? prev : emptyDraft(null);
      }
      if (prev.businessId === businessId) return prev;
      const defaultChannel = business?.fulfillment_mode === "delivery" ? "delivery" : "pickup";
      return { ...emptyDraft(businessId), channel: defaultChannel };
    });
  }, [businessId, items.length, business?.fulfillment_mode]);

  useEffect(() => {
    if (!business) return;
    const mode = business.fulfillment_mode || (business.delivery_enabled ? "both" : "pickup");
    const allowed =
      mode === "delivery" ? ["delivery"] : mode === "both" ? ["pickup", "delivery"] : ["pickup"];
    if (allowed.includes(draft.channel)) return;
    setDraft((prev) => ({
      ...prev,
      channel: allowed[0],
      driverMode: null,
      driverId: null,
      driver: null,
    }));
  }, [business, draft.channel]);

  useEffect(() => {
    try {
      if (!draft.businessId) {
        sessionStorage.removeItem(STORAGE_KEY);
      } else {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      }
    } catch {
      // sessionStorage no disponible
    }
  }, [draft]);

  useEffect(() => {
    const onReset = () => setDraft(emptyDraft(null));
    window.addEventListener(SESSION_RESET_EVENT, onReset);
    return () => window.removeEventListener(SESSION_RESET_EVENT, onReset);
  }, []);

  const setAddressId = useCallback((addressId) => {
    setDraft((prev) => {
      if (prev.addressId === addressId) return prev;
      return {
        ...prev,
        addressId,
        driverId: null,
        driver: null,
        driverMode: prev.driverMode === "auto" ? "auto" : null,
      };
    });
  }, []);

  const setChannel = useCallback((channel) => {
    setDraft((prev) => {
      if (prev.channel === channel) return prev;
      return {
        ...prev,
        channel,
        ...(channel === "aytencargo"
          ? {}
          : { driverMode: null, driverId: null, driver: null }),
      };
    });
  }, []);

  const selectDriver = useCallback((driver) => {
    setDraft((prev) => ({
      ...prev,
      driverMode: driver ? "driver" : null,
      driverId: driver ? driver.id : null,
      driver: driver ? driverSnapshot(driver) : null,
    }));
  }, []);

  const selectAuto = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      driverMode: "auto",
      driverId: null,
      driver: null,
    }));
  }, []);

  const reset = useCallback(() => {
    setDraft(emptyDraft(businessId));
  }, [businessId]);

  const value = useMemo(
    () => ({
      draft,
      addressId: draft.addressId,
      channel: draft.channel,
      driverMode: draft.driverMode,
      driverId: draft.driverId,
      driver: draft.driver,
      setAddressId,
      setChannel,
      selectDriver,
      selectAuto,
      reset,
    }),
    [draft, setAddressId, setChannel, selectDriver, selectAuto, reset]
  );

  return (
    <CheckoutDraftContext.Provider value={value}>{children}</CheckoutDraftContext.Provider>
  );
};
