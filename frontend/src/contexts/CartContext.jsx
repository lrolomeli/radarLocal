import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SESSION_RESET_EVENT } from "../services/session.js";
import { storefrontService } from "../services/storefrontService.js";

const STORAGE_KEY = "ecd_cart";

const sumQuantities = (items) =>
  (items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

const CartContext = createContext(null);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};

export const lineId = (productId, variantLabel = "") => `${productId}::${variantLabel || ""}`;

const normalizeItems = (items) =>
  (items || []).map((item) => {
    const variantLabel = item.variant_label || "";
    return { ...item, variant_label: variantLabel, line_id: lineId(item.product_id, variantLabel) };
  });

const read = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (value && Array.isArray(value.items)) {
      return { ...value, items: normalizeItems(value.items) };
    }
    return null;
  } catch {
    return null;
  }
};

const buildEntry = (product, quantity, variantLabel, note = "") => ({
  product_id: product.id,
  name: product.name,
  price: Number(product.price),
  image: product.image || null,
  unit_key: product.unit_key,
  unit_step: Number(product.unit_step) || 1,
  unit_decimals: Number(product.unit_decimals) || 0,
  unit_short: product.unit_short || "",
  variant_label: variantLabel || "",
  line_id: lineId(product.id, variantLabel),
  quantity,
  note: note || "",
});

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(read);
  const { data: config } = useQuery({
    queryKey: ["config"],
    queryFn: () => storefrontService.config(),
  });
  const maxItems = useMemo(() => {
    const value = Number(config?.order_max_items);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
  }, [config]);

  useEffect(() => {
    if (!cart || !cart.items.length) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const onReset = () => setCart(null);
    window.addEventListener(SESSION_RESET_EVENT, onReset);
    return () => window.removeEventListener(SESSION_RESET_EVENT, onReset);
  }, []);

  const businessId = cart?.business?.id ?? null;
  const items = useMemo(() => cart?.items ?? [], [cart]);

  const addItem = useCallback((business, product, quantity, variantLabel = "", note = "") => {
    if (!quantity || quantity <= 0) return { ok: false, reason: "invalid_quantity" };
    const current = read();
    if (current && current.items.length && current.business.id !== business.id) {
      return { ok: false, reason: "other_business", business: current.business };
    }
    if (maxItems !== null && sumQuantities(current?.items) + Number(quantity) > maxItems) {
      return { ok: false, reason: "max_items", maxItems };
    }
    const nextItems = [...(current?.items ?? [])];
    const targetLineId = lineId(product.id, variantLabel);
    const index = nextItems.findIndex((i) => i.line_id === targetLineId);
    if (index >= 0) {
      nextItems[index] = { ...nextItems[index], quantity: nextItems[index].quantity + quantity };
    } else {
      nextItems.push(buildEntry(product, quantity, variantLabel, note));
    }
    setCart({
      business: {
        id: business.id,
        slug: business.slug,
        name: business.name,
        logo: business.logo || null,
        reputation_exempt: business.reputation_exempt === true,
        delivery_time_estimate: business.delivery_time_estimate || null,
        delivery_enabled: business.delivery_enabled === true,
        direct_sales_enabled: business.direct_sales_enabled === true,
        pickup_enabled: business.pickup_enabled === true,
        self_fulfillment_status: business.self_fulfillment_status || "disabled",
        direct_delivery_mode: business.direct_delivery_mode || "fixed",
        direct_delivery_fixed_fee: Number(business.direct_delivery_fixed_fee) || 0,
        direct_delivery_block_meters: Number(business.direct_delivery_block_meters) || 100,
        direct_delivery_block_price: Number(business.direct_delivery_block_price) || 0,
        direct_delivery_max_distance_km: business.direct_delivery_max_distance_km ?? null,
        direct_delivery_time_estimate: business.direct_delivery_time_estimate || null,
      },
      items: nextItems,
    });
    return { ok: true };
  }, [maxItems]);

  const replaceCart = useCallback((business, product, quantity, variantLabel = "") => {
    if (maxItems !== null && Number(quantity) > maxItems) {
      return { ok: false, reason: "max_items", maxItems };
    }
    setCart({
      business: {
        id: business.id,
        slug: business.slug,
        name: business.name,
        logo: business.logo || null,
        reputation_exempt: business.reputation_exempt === true,
        delivery_time_estimate: business.delivery_time_estimate || null,
        delivery_enabled: business.delivery_enabled === true,
        direct_sales_enabled: business.direct_sales_enabled === true,
        pickup_enabled: business.pickup_enabled === true,
        self_fulfillment_status: business.self_fulfillment_status || "disabled",
        direct_delivery_mode: business.direct_delivery_mode || "fixed",
        direct_delivery_fixed_fee: Number(business.direct_delivery_fixed_fee) || 0,
        direct_delivery_block_meters: Number(business.direct_delivery_block_meters) || 100,
        direct_delivery_block_price: Number(business.direct_delivery_block_price) || 0,
        direct_delivery_max_distance_km: business.direct_delivery_max_distance_km ?? null,
        direct_delivery_time_estimate: business.direct_delivery_time_estimate || null,
      },
      items: [buildEntry(product, quantity, variantLabel)],
    });
    return { ok: true };
  }, [maxItems]);

  const setQuantity = useCallback((key, quantity) => {
    let result = { ok: true };
    setCart((prev) => {
      if (!prev) return prev;
      if (!quantity || quantity <= 0) {
        return { ...prev, items: prev.items.filter((i) => i.line_id !== key) };
      }
      if (maxItems !== null) {
        const otherTotal = sumQuantities(prev.items.filter((i) => i.line_id !== key));
        if (otherTotal + Number(quantity) > maxItems) {
          result = { ok: false, reason: "max_items", maxItems };
          return prev;
        }
      }
      return {
        ...prev,
        items: prev.items.map((i) => (i.line_id === key ? { ...i, quantity } : i)),
      };
    });
    return result;
  }, [maxItems]);

  const setNote = useCallback((key, note) => {
    setCart((prev) =>
      prev
        ? { ...prev, items: prev.items.map((i) => (i.line_id === key ? { ...i, note } : i)) }
        : prev
    );
  }, []);

  const removeItem = useCallback((key) => {
    setCart((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((i) => i.line_id !== key);
      return items.length ? { ...prev, items } : null;
    });
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setCart(null);
  }, []);

  const subtotal = useMemo(
    () => Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100,
    [items]
  );
  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const itemsCount = useMemo(() => Math.ceil(count), [count]);

  return (
    <CartContext.Provider
      value={{
        business: cart?.business ?? null,
        businessId,
        items,
        subtotal,
        count,
        itemsCount,
        maxItems,
        addItem,
        replaceCart,
        setQuantity,
        setNote,
        removeItem,
        clear,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
