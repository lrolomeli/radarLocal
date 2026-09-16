import { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Store, Clock, MapPin, ChevronLeft, AlertTriangle } from "lucide-react";
import { useToast } from "../contexts/ToastContext.jsx";
import { useUserLocation } from "../hooks/useUserLocation.js";
import { storefrontService } from "../services/storefrontService.js";
import ProductRow from "../components/storefront/ProductRow.jsx";

const BusinessPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { push } = useToast();
  const { location } = useUserLocation();
  const [quantities, setQuantities] = useState({});
  const [activeCategory, setActiveCategory] = useState("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["storefront", "business", slug, location?.lat, location?.lng],
    queryFn: () => storefrontService.business(slug, location || {}),
  });

  const grouped = useMemo(() => {
    if (!data) return [];
    const byCategory = new Map();
    for (const product of data.products) {
      const key = product.category_id ?? 0;
      if (!byCategory.has(key)) byCategory.set(key, []);
      byCategory.get(key).push(product);
    }
    const nameOf = (id) => data.categories.find((c) => c.id === id)?.name || "Otros";
    return [...byCategory.entries()].map(([id, products]) => ({
      id,
      name: nameOf(id),
      products,
    }));
  }, [data]);

  const visible = activeCategory
    ? grouped.filter((g) => String(g.id) === activeCategory)
    : grouped;

  const quantityOf = (id) => quantities[id] ?? 0;
  const setQuantity = (id, value) => setQuantities((prev) => ({ ...prev, [id]: value }));

  const addToCart = (product) => {
    const qty = quantityOf(product.id);
    if (!qty) return push("Elige una cantidad primero", "error");
    push(`Carrito: ${qty} ${product.unit_short || ""} de ${product.name} (lo habilitamos en la Fase 6)`, "info", 4000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ate-bg-page">
        <div className="h-40 bg-ate-bg-badge animate-skeleton-pulse" />
        <div className="p-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen grid place-items-center bg-ate-bg-page px-6 text-center">
        <div>
          <Store size={30} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {error?.status === 404 ? "Este negocio no existe o no está disponible." : error?.message || "No se pudo cargar el negocio."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  const { business } = data;

  return (
    <div className="min-h-screen bg-ate-bg-page pb-10">
      <div className="relative">
        <div className="h-40 bg-ate-bg-badge">
          {business.banner ? (
            <img src={business.banner} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="grid place-items-center h-full text-ate-text-hint">
              <Store size={26} />
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Regresar"
          className="absolute top-3 left-3 grid place-items-center w-9 h-9 rounded-full bg-ate-bg-card/90 border border-ate-border text-ate-text-primary"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      <div className="px-4 -mt-8 animate-fade-slide-up">
        <div className="flex items-end gap-3">
          <span className="grid place-items-center w-16 h-16 shrink-0 rounded-ate-lg bg-ate-bg-card border-2 border-ate-bg-card overflow-hidden shadow-ate-modal">
            {business.logo ? (
              <img src={business.logo} alt="" className="w-full h-full object-cover" />
            ) : (
              <Store size={22} className="text-ate-text-hint" />
            )}
          </span>
        </div>

        <h1 className="text-ate-xl font-bold text-ate-text-primary m-0 mt-3">{business.name}</h1>

        <div className="flex flex-wrap items-center gap-2 mt-2">
          <span
            className={`rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold text-white ${
              business.is_open ? "bg-ate-green" : "bg-ate-black"
            }`}
          >
            {business.is_open ? "Abierto" : "Cerrado"}
          </span>
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
            <Clock size={11} /> {data.products.length} productos
          </span>
          {business.distance_km !== null && (
            <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
              <MapPin size={11} /> a {business.distance_km} km
            </span>
          )}
          {business.in_range === false && (
            <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-red text-white">
              Fuera de tu rango
            </span>
          )}
        </div>

        {business.description && (
          <p className="text-ate-sm text-ate-text-secondary mt-3 mb-0">{business.description}</p>
        )}

        {business.address?.street && (
          <p className="flex items-center gap-1 text-ate-2xs text-ate-text-hint mt-2 mb-0">
            <MapPin size={11} />
            {[business.address.street, business.address.ext_num, business.address.colonia, business.address.city]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}

        {!business.is_open && (
          <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
            <AlertTriangle size={16} className="text-ate-amber shrink-0 mt-0.5" />
            <p className="text-ate-xs text-ate-text-secondary m-0">
              El negocio está cerrado ahora mismo. Puedes explorar su catálogo, pero los pedidos se
              habilitan en su horario.
            </p>
          </div>
        )}

        {grouped.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 mt-4 -mx-4 px-4">
            <button
              type="button"
              onClick={() => setActiveCategory("")}
              className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
                !activeCategory
                  ? "bg-ate-black text-white border-ate-black"
                  : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
              }`}
            >
              Todo
            </button>
            {grouped.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setActiveCategory(String(group.id))}
                className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
                  activeCategory === String(group.id)
                    ? "bg-ate-black text-white border-ate-black"
                    : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                }`}
              >
                {group.name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-5">
          {visible.map((group) => (
            <section key={group.id}>
              <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">{group.name}</h2>
              <ul className="list-none p-0 m-0 space-y-3">
                {group.products.map((product) => (
                  <ProductRow
                    key={product.id}
                    product={product}
                    quantity={quantityOf(product.id)}
                    onQuantityChange={(value) => setQuantity(product.id, value)}
                    onAdd={() => addToCart(product)}
                  />
                ))}
              </ul>
            </section>
          ))}
          {!data.products.length && (
            <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
              <p className="text-ate-sm text-ate-text-secondary m-0">
                Este negocio todavía no publicó productos.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BusinessPage;
