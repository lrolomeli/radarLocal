import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import {
  BUSINESS_CLOSED_CAN_ADD_MESSAGE,
  BUSINESS_MENU_ONLY_MESSAGE,
  BUSINESS_PAUSED_MESSAGE,
} from "../utils/messages.js";

export function useAddProductToCart() {
  const navigate = useNavigate();
  const cart = useCart();
  const { push } = useToast();

  const addToCart = useCallback(
    (business, product, quantity = 1) => {
      if (business?.orders_paused) {
        push(BUSINESS_PAUSED_MESSAGE, "info");
        return;
      }
      if (business?.fulfillment_mode === "menu_only" || business?.orders_enabled === false) {
        push(BUSINESS_MENU_ONLY_MESSAGE, "info");
        return;
      }
      if ((product.options || []).length > 0 || (product.grouping_ids || []).length > 0) {
        navigate(`/${business.slug}`);
        return;
      }

      const result = cart.addItem(business, product, quantity);
      if (!result.ok && result.reason === "other_business") {
        const replace = window.confirm(
          `Tu carrito tiene productos de "${result.business.name}". ¿Quieres vaciarlo y agregar los de ${business.name}?`
        );
        if (!replace) return;
        cart.replaceCart(business, product, quantity);
        push(
          business?.is_open ? "Carrito actualizado" : BUSINESS_CLOSED_CAN_ADD_MESSAGE,
          business?.is_open ? "success" : "info"
        );
        navigate(`/${business.slug}`);
        return;
      }
      if (!result.ok) {
        push("No se pudo agregar el producto", "error");
        return;
      }

      if (!business?.is_open) push(BUSINESS_CLOSED_CAN_ADD_MESSAGE, "info");
      else push(`${quantity} ${product.unit_short || ""} de ${product.name} agregado`, "success");
      navigate(`/${business.slug}`);
    },
    [cart, navigate, push]
  );

  return { addToCart };
}
