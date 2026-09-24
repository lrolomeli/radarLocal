import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { SESSION_RESET_EVENT } from "../services/session.js";

const STORAGE_KEY = "ecd_cart";

const CartContext = createContext(null);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};

const read = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (value && Array.isArray(value.items)) return value;
    return null;
  } catch {
    return null;
  }
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(read);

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

  const addItem = useCallback(
    (business, product, quantity) => {
      if (!quantity || quantity <= 0) return { ok: false, reason: "invalid_quantity" };
      const current = read();
      if (current && current.items.length && current.business.id !== business.id) {
        return { ok: false, reason: "other_business", business: current.business };
      }
      const nextItems = [...(current?.items ?? [])];
      const index = nextItems.findIndex((i) => i.product_id === product.id);
      const entry = {
        product_id: product.id,
        name: product.name,
        price: Number(product.price),
        image: product.image || null,
        unit_key: product.unit_key,
        unit_step: Number(product.unit_step) || 1,
        unit_decimals: Number(product.unit_decimals) || 0,
        unit_short: product.unit_short || "",
        note: index >= 0 ? nextItems[index].note : "",
      };
      if (index >= 0) {
        nextItems[index] = { ...nextItems[index], quantity: nextItems[index].quantity + quantity };
      } else {
        nextItems.push({ ...entry, quantity });
      }
      setCart({
        business: {
          id: business.id,
          slug: business.slug,
          name: business.name,
          logo: business.logo || null,
          reputation_exempt: business.reputation_exempt === true,
        },
        items: nextItems,
      });
      return { ok: true };
    },
    []
  );

  const replaceCart = useCallback((business, product, quantity) => {
    setCart({
      business: {
        id: business.id,
        slug: business.slug,
        name: business.name,
        logo: business.logo || null,
        reputation_exempt: business.reputation_exempt === true,
      },
      items: [
        {
          product_id: product.id,
          name: product.name,
          price: Number(product.price),
          image: product.image || null,
          unit_key: product.unit_key,
          unit_step: Number(product.unit_step) || 1,
          unit_decimals: Number(product.unit_decimals) || 0,
          unit_short: product.unit_short || "",
          quantity,
          note: "",
        },
      ],
    });
    return { ok: true };
  }, []);

  const setQuantity = useCallback((productId, quantity) => {
    setCart((prev) => {
      if (!prev) return prev;
      if (!quantity || quantity <= 0) {
        return { ...prev, items: prev.items.filter((i) => i.product_id !== productId) };
      }
      return {
        ...prev,
        items: prev.items.map((i) => (i.product_id === productId ? { ...i, quantity } : i)),
      };
    });
  }, []);

  const setNote = useCallback((productId, note) => {
    setCart((prev) =>
      prev
        ? { ...prev, items: prev.items.map((i) => (i.product_id === productId ? { ...i, note } : i)) }
        : prev
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setCart((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((i) => i.product_id !== productId);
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
