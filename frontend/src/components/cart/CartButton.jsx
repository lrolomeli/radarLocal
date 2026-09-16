import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { useCart } from "../../contexts/CartContext.jsx";

const CartButton = ({ className = "" }) => {
  const { count } = useCart();
  if (!count) return null;

  return (
    <Link
      to="/carrito"
      aria-label={`Carrito con ${count} artículos`}
      className={`relative grid place-items-center w-10 h-10 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary no-underline ${className}`}
    >
      <ShoppingCart size={18} />
      <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 grid place-items-center rounded-full bg-ate-black text-white text-ate-2xs font-bold">
        {count % 1 === 0 ? count : count.toFixed(1)}
      </span>
    </Link>
  );
};

export default CartButton;
