import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";

const OUT_OF_RANGE_MESSAGE =
  "No es posible agregar productos de este comercio por la distancia de entrega. Puedes seleccionar productos de otro negocio. Estamos trabajando para expandir nuestro servicio.";

export function useAddProductToCart() {
  const navigate = useNavigate();
  const cart = useCart();
  const { push } = useToast();

  return useCallback(
    (business, product, quantity = 1) => {
      if (!business?.is_open) {
        push("El negocio está cerrado en este momento", "error");
        return;
      }
      if (business.in_range === false) {
        push(OUT_OF_RANGE_MESSAGE, "error", 7000);
        return;
      }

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
    [cart, navigate, push]
  );
}
