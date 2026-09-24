import { useEffect } from "react";

export function useHighlightOrder(orderId, { ready = false } = {}) {
  useEffect(() => {
    if (!orderId || !ready) return;
    const el = document.getElementById(`order-${orderId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-ate-amber");
    const timer = setTimeout(() => el.classList.remove("ring-2", "ring-ate-amber"), 4000);
    return () => clearTimeout(timer);
  }, [orderId, ready]);
}
