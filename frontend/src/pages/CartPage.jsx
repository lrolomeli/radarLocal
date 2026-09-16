import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, Store, ArrowRight, Trash2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { storefrontService } from "../services/storefrontService.js";
import { computeDeliveryFee } from "../services/orderService.js";
import { formatPrice } from "../utils/units.js";
import StoreHeader from "../components/storefront/StoreHeader.jsx";
import CartItemRow from "../components/cart/CartItemRow.jsx";

const CartPage = () => {
  const { isLoggedIn } = useAuth();
  const {
    business,
    items,
    subtotal,
    itemsCount,
    setQuantity,
    setNote,
    removeItem,
    clear,
  } = useCart();

  const { data: config } = useQuery({
    queryKey: ["storefront", "config"],
    queryFn: () => storefrontService.config(),
    staleTime: 5 * 60 * 1000,
  });

  const deliveryFee = computeDeliveryFee(itemsCount, config);
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;

  if (!items.length) {
    return (
      <div className="min-h-screen bg-ate-bg-page flex flex-col">
        <StoreHeader backTo="/" />
        <div className="flex-1 grid place-items-center px-8 text-center">
          <div>
            <ShoppingBag size={30} className="mx-auto mb-2 text-ate-text-hint" />
            <p className="text-ate-sm text-ate-text-secondary m-0">Tu carrito está vacío.</p>
            <Link
              to="/"
              className="inline-block mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
            >
              Explorar negocios
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ate-bg-page pb-40">
      <StoreHeader
        backTo={`/${business.slug}`}
        right={
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-red bg-transparent border-none cursor-pointer"
          >
            <Trash2 size={13} /> Vaciar
          </button>
        }
      />

      <main className="px-4 animate-fade-slide-up">
        <Link
          to={`/${business.slug}`}
          className="flex items-center gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border px-3 py-2.5 mt-2 mb-4 no-underline"
        >
          <span className="grid place-items-center w-8 h-8 shrink-0 rounded-ate-md bg-ate-bg-card overflow-hidden">
            {business.logo ? (
              <img src={business.logo} alt="" className="w-full h-full object-cover" />
            ) : (
              <Store size={15} className="text-ate-text-hint" />
            )}
          </span>
          <span className="flex-1 text-ate-xs font-semibold text-ate-text-primary truncate">
            {business.name}
          </span>
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-link">
            Seguir comprando <ArrowRight size={12} />
          </span>
        </Link>

        <h1 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-3">Tu carrito</h1>

        <ul className="list-none p-0 m-0 space-y-3">
          {items.map((item) => (
            <CartItemRow
              key={item.product_id}
              item={item}
              onQuantityChange={(value) => setQuantity(item.product_id, value)}
              onNoteChange={(value) => setNote(item.product_id, value)}
              onRemove={() => removeItem(item.product_id)}
            />
          ))}
        </ul>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
          <dl className="m-0 space-y-2 text-ate-sm">
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Productos</dt>
              <dd className="text-ate-text-primary m-0">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">
                Envío <span className="text-ate-text-hint">({itemsCount} artículos)</span>
              </dt>
              <dd className="text-ate-text-primary m-0">{formatPrice(deliveryFee)}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-ate-border">
              <dt className="font-bold text-ate-text-primary">Total</dt>
              <dd className="font-bold text-ate-text-primary m-0">{formatPrice(total)}</dd>
            </div>
          </dl>
          <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
            El costo de envío lo confirma el servidor al crear el pedido.
          </p>
        </section>
      </main>

      <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-page/95 backdrop-blur border-t border-ate-border p-4 max-w-[480px] mx-auto">
        {isLoggedIn ? (
          <Link
            to="/carrito/checkout"
            className="block w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold text-center leading-[3rem] no-underline"
          >
            Continuar · {formatPrice(total)}
          </Link>
        ) : (
          <Link
            to="/auth/login"
            state={{ from: "/carrito/checkout" }}
            className="block w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold text-center leading-[3rem] no-underline"
          >
            Inicia sesión para continuar
          </Link>
        )}
      </div>
    </div>
  );
};

export default CartPage;
