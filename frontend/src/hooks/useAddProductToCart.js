import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useRangeGate } from "./useRangeGate.js";

export function useAddProductToCart() {
  const navigate = useNavigate();
  const cart = useCart();
  const { push } = useToast();
  const { ensureInRange, pending } = useRangeGate();

  const addToCart = useCallback(
    async (business, product, quantity = 1) => {
      if ((product.options || []).length > 0 || (product.grouping_ids || []).length > 0) {
        navigate(`/${business.slug}`);
        return;
      }

      if (!business?.is_open) {
        push("El negocio está cerrado en este momento", "error");
        return;
      }

      const inRange = await ensureInRange(business);
      if (!inRange) return;

      const result = cart.addItem(business, product, quantity);
      if (!result.ok && result.reason === "other_business") {
        const replace = window.confirm(
          `Tu carrito tiene productos de "${result.business.name}". ¿Quieres vaciarlo y agregar los de ${business.name}?`
        );
        if (!replace) return;
        cart.replaceCart(business, product, quantity);
        push("Carrito actualizado", "success");
        navigate(`/${business.slug}`);
        return;
      }
      if (!result.ok) {
        push("No se pudo agregar el producto", "error");
        return;
      }

      push(`${quantity} ${product.unit_short || ""} de ${product.name} agregado`, "success");
      navigate(`/${business.slug}`);
    },
    [cart, ensureInRange, navigate, push]
  );

  return { addToCart, pending };
}
