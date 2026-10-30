import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search, X } from "lucide-react";
import { useEffectiveLocation } from "../../hooks/useEffectiveLocation.js";
import { useAddProductToCart } from "../../hooks/useAddProductToCart.js";
import { storefrontService } from "../../services/storefrontService.js";
import { formatPrice } from "../../utils/units.js";
import { categoryLabel } from "../../utils/businessCategories.js";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import Dialog from "../../ui/Dialog.jsx";

const businessStatusLine = (business) =>
  [
    categoryLabel(business.category),
    business.is_open ? "Abierto" : "Cerrado",
    business.distance_km !== null && business.distance_km !== undefined
      ? `a ${business.distance_km} km`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

const ProductSearchModal = ({ open, onClose }) => {
  const { location } = useEffectiveLocation();
  const { addToCart } = useAddProductToCart();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDebounced("");
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const term = debounced.trim();

  const {
    data: businesses,
    isLoading: loadingBusinesses,
    isError: businessesError,
  } = useQuery({
    queryKey: ["storefront", "business-search", term, location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.directory({
        search: term,
        lat: location?.lat,
        lng: location?.lng,
      }),
    enabled: open && term.length > 0,
  });

  const {
    data: products,
    isLoading: loadingProducts,
    isError: productsError,
    error,
  } = useQuery({
    queryKey: ["storefront", "product-search", term, location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.searchProducts({
        search: term,
        lat: location?.lat,
        lng: location?.lng,
      }),
    enabled: open && term.length > 0,
  });

  const isLoading = loadingBusinesses || loadingProducts;
  const isError = businessesError && productsError;
  const businessResults = businesses || [];
  const productResults = products || [];
  const hasResults = businessResults.length > 0 || productResults.length > 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label="Buscar negocios y productos"
      variant="spotlight"
      zIndex={700}
      animation="animate-spotlight-in"
      initialFocusRef={inputRef}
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
              placeholder="Buscar negocios o productos…"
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
              Escribe el nombre de un negocio o producto para buscarlo en los negocios
              cercanos.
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
          ) : hasResults ? (
            <ul className="list-none p-0 m-0 space-y-3">
              {businessResults.map((business) => (
                <li key={`business-${business.id}`}>
                  <Link
                    to={`/${business.slug}`}
                    onClick={onClose}
                    className="w-full text-left flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 no-underline"
                  >
                    <BusinessLogo
                      logo={business.logo}
                      className="w-14 h-14 rounded-ate-md border border-ate-border p-2"
                      iconSize={22}
                      iconClassName="text-ate-text-hint"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                        {business.name}
                      </span>
                      <span className="block text-ate-2xs text-ate-text-hint truncate mt-0.5">
                        {businessStatusLine(business)}
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-ate-text-hint" />
                  </Link>
                </li>
              ))}

              {productResults.map((product) => (
                <li key={`product-${product.id}`}>
                  <button
                    type="button"
                    onClick={() => addToCart(product.business, product, 1)}
                    className="w-full text-left flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
                  >
                    {product.image && product.business.catalog_images_enabled !== false && (
                      <span className="grid place-items-center w-14 h-14 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                        <img
                          src={product.image}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover"
                         decoding="async" />
                      </span>
                    )}

                    <span className="flex-1 min-w-0">
                      <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                        {product.name}
                      </span>
                      <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <BusinessLogo
                          logo={product.business.logo}
                          className="w-4 h-4 rounded-full"
                          iconSize={9}
                          iconClassName="text-ate-text-hint"
                        />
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
    </Dialog>
  );
};

export default ProductSearchModal;
