import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Store, X } from "lucide-react";
import { useLocation } from "../../contexts/LocationContext.jsx";
import { useAddProductToCart } from "../../hooks/useAddProductToCart.js";
import { storefrontService } from "../../services/storefrontService.js";
import { formatPrice } from "../../utils/units.js";

const ProductSearchModal = ({ open, onClose }) => {
  const { location } = useLocation();
  const { addToCart, pending } = useAddProductToCart();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDebounced("");
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const term = debounced.trim();

  const { data: results, isLoading, isError, error } = useQuery({
    queryKey: ["storefront", "product-search", term, location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.searchProducts({
        search: term,
        lat: location?.lat,
        lng: location?.lng,
        inRange: Boolean(location),
      }),
    enabled: open && term.length > 0,
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[700] flex items-start justify-center px-3 pt-[10vh]">
      <div
        className="absolute inset-0 bg-black/45 animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar productos"
        className="relative w-full max-w-[480px] min-h-40 max-h-[68vh] flex flex-col overflow-hidden rounded-ate-lg bg-ate-bg-card border border-ate-border shadow-ate-modal animate-spotlight-in"
      >
        <div className="flex items-center gap-2 px-4 h-16 border-b border-ate-border shrink-0">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar productos…"
              className="w-full h-11 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
          {!term ? (
            <p className="text-ate-sm text-ate-text-secondary text-center mt-8">
              Escribe el nombre de un producto para buscarlo en los negocios cercanos.
            </p>
          ) : isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
                />
              ))}
            </div>
          ) : isError ? (
            <p className="text-ate-sm text-ate-red text-center mt-8">
              {error?.message || "No se pudo buscar."}
            </p>
          ) : results?.length ? (
            <ul className="list-none p-0 m-0 space-y-3">
              {results.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => addToCart(product.business, product, 1)}
                    className="w-full text-left flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 disabled:opacity-60"
                  >
                    <span className="grid place-items-center w-14 h-14 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Store size={18} className="text-ate-text-hint" />
                      )}
                    </span>

                    <span className="flex-1 min-w-0">
                      <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                        {product.name}
                      </span>
                      <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <span className="grid place-items-center w-4 h-4 shrink-0 rounded-full bg-ate-bg-badge overflow-hidden">
                          {product.business.logo ? (
                            <img
                              src={product.business.logo}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Store size={9} className="text-ate-text-hint" />
                          )}
                        </span>
                        <span className="text-ate-2xs text-ate-text-hint truncate">
                          {product.business.name}
                        </span>
                        {!product.business.is_open && (
                          <span className="text-ate-2xs font-semibold text-ate-text-hint shrink-0">
                            · Cerrado
                          </span>
                        )}
                      </span>
                      <span className="block text-ate-sm font-bold text-ate-text-primary mt-1">
                        {formatPrice(product.price)}
                        {product.unit_short && (
                          <span className="text-ate-2xs font-medium text-ate-text-hint">
                            {" "}
                            /{product.unit_short}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ate-sm text-ate-text-secondary text-center mt-8">
              Sin resultados para “{term}”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductSearchModal;
