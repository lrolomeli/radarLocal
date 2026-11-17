import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store, MapPin, AlertTriangle, ShoppingCart, Shapes, Clock, ChevronRight, BookOpen, BadgeCheck, Info, MessageCircle, Truck } from "lucide-react";
import { catalogRequestLink } from "../config.js";
import { useToast } from "../contexts/ToastContext.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { useAddresses } from "../hooks/useAddressGate.js";
import { useBack } from "../hooks/useBack.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { useHeaderTitle } from "../contexts/HeaderTitleContext.jsx";
import { storefrontService } from "../services/storefrontService.js";
import { formatPrice } from "../utils/units.js";
import {
  ADDRESS_REQUIRED_GUEST_NOTICE,
  ADDRESS_REQUIRED_NOTICE,
  BUSINESS_CLOSED_CAN_ADD_MESSAGE,
  BUSINESS_MENU_ONLY_MESSAGE,
  BUSINESS_PAUSED_MESSAGE,
  MAX_ITEMS_MESSAGE,
} from "../utils/messages.js";
import ProductCard from "../components/storefront/ProductCard.jsx";
import GroupingPicker from "../components/storefront/GroupingPicker.jsx";
import ProductSheet from "../components/storefront/ProductSheet.jsx";
import BusinessMenuModal from "../components/storefront/BusinessMenuModal.jsx";
import CatalogRequestNotice from "../components/storefront/CatalogRequestNotice.jsx";
import ClaimBusinessModal from "../components/storefront/ClaimBusinessModal.jsx";
import MarketBusinessSummary from "../components/market/MarketBusinessSummary.jsx";
import BusinessSocialPanel from "../components/social/BusinessSocialPanel.jsx";
import ErrorState from "../ui/ErrorState.jsx";
import BusinessHours, { BusinessHoursWeek } from "../components/storefront/BusinessHours.jsx";
import BusinessLogo from "../ui/BusinessLogo.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";

const BusinessPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const goBack = useBack();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const { isLoggedIn } = useAuth();
  const cart = useCart();
  const { location } = useEffectiveLocation();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses({ enabled: isLoggedIn });
  const [searchParams] = useSearchParams();
  const [activeCategory, setActiveCategory] = useState("");
  const [pickerGrouping, setPickerGrouping] = useState(null);
  const [sheetProduct, setSheetProduct] = useState(null);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [addressWizardOpen, setAddressWizardOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["storefront", "business", slug, location?.lat, location?.lng],
    queryFn: () => storefrontService.business(slug, location || {}),
  });

  const metaBusiness = data?.business;
  const { setTitle } = useHeaderTitle();

  useEffect(() => {
    if (
      searchParams.get("reclamar") === "1" &&
      metaBusiness &&
      metaBusiness.consent_status !== "approved"
    ) {
      setClaimOpen(true);
    }
  }, [searchParams, metaBusiness]);

  usePageMeta({
    title: metaBusiness?.name,
    description: metaBusiness?.description,
    image: metaBusiness?.banner,
    type: "business.business",
    enabled: Boolean(metaBusiness),
  });

  useEffect(() => {
    setTitle(metaBusiness?.name || null);
    return () => setTitle(null);
  }, [metaBusiness?.name, setTitle]);

  const hasOrderAddress = (addresses || []).some((a) => a.latitude && a.longitude);
  const deliveryMode = metaBusiness?.fulfillment_mode;
  const canDeliver =
    deliveryMode === "delivery" ||
    deliveryMode === "both" ||
    (deliveryMode == null && metaBusiness?.delivery_enabled === true);
  const needsAddress = canDeliver && (!isLoggedIn || (!loadingAddresses && !hasOrderAddress));
  const addressToComplete = (addresses || []).find((a) => !a.latitude || !a.longitude) || null;

  const openAddressRegistration = () => {
    if (!isLoggedIn) {
      navigate("/auth/login", { state: { from: `/${slug}` } });
      return;
    }
    setAddressWizardOpen(true);
  };


  const grouped = useMemo(() => {
    if (!data) return [];
    const byCategory = new Map();
    for (const product of data.products) {
      const key = product.category_id ?? 0;
      if (!byCategory.has(key)) byCategory.set(key, []);
      byCategory.get(key).push(product);
    }
    return [...byCategory.entries()].map(([id, products]) => {
      const category = data.categories.find((c) => c.id === id) || null;
      return {
        id,
        name: category?.name || "Otros",
        isUncategorized: !category,
        products,
      };
    });
  }, [data]);

  const groupings = useMemo(() => {
    if (!data) return [];
    return (data.groupings || [])
      .map((grouping) => {
        const products = data.products.filter((p) =>
          (p.grouping_ids || []).includes(grouping.id)
        );
        return {
          ...grouping,
          products,
          image: grouping.image || products.find((p) => p.image)?.image || null,
        };
      })
      .filter((grouping) => grouping.products.length > 0);
  }, [data]);

  const visible = activeCategory
    ? grouped.filter((g) => String(g.id) === activeCategory)
    : grouped;

  const addToCart = (product, quantity = Number(product.unit_step) || 1, variantLabel = "", note = "") => {
    if (data.business.orders_paused) return push(BUSINESS_PAUSED_MESSAGE, "info");
    if (data.business.fulfillment_mode === "menu_only" || data.business.orders_enabled === false) {
      return push(BUSINESS_MENU_ONLY_MESSAGE, "info");
    }
    if (!quantity) return push("Elige una cantidad primero", "error");

    const result = cart.addItem(data.business, product, quantity, variantLabel, note);
    if (!result.ok && result.reason === "max_items") {
      return push(MAX_ITEMS_MESSAGE(result.maxItems), "error");
    }
    if (!result.ok && result.reason === "other_business") {
      const replace = window.confirm(
        `Tu carrito tiene productos de "${result.business.name}". ¿Quieres vaciarlo y agregar los de ${data.business.name}?`
      );
      if (!replace) return;
      const replaced = cart.replaceCart(data.business, product, quantity, variantLabel);
      if (!replaced.ok && replaced.reason === "max_items") {
        return push(MAX_ITEMS_MESSAGE(replaced.maxItems), "error");
      }
      push(
        data.business.is_open ? "Carrito actualizado" : BUSINESS_CLOSED_CAN_ADD_MESSAGE,
        data.business.is_open ? "success" : "info"
      );
      return;
    }
    if (!result.ok) return push("No se pudo agregar el producto", "error");

    if (!data.business.is_open) push(BUSINESS_CLOSED_CAN_ADD_MESSAGE, "info");
    else push(`${quantity} ${product.unit_short || ""} de ${product.name} agregado`, "success");
  };

  const handleSheetConfirm = (product, quantity, variantLabel, note) => {
    setSheetProduct(null);
    addToCart(product, quantity, variantLabel, note);
  };

  const handlePickerSelect = (product) => {
    setPickerGrouping(null);
    setSheetProduct(product);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ate-bg-page">
        <div className="h-44 bg-ate-bg-badge animate-skeleton-pulse" />
        <div className="flex justify-center -mt-10">
          <div className="w-20 h-20 rounded-full bg-ate-bg-card border-4 border-ate-bg-page animate-skeleton-pulse" />
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen grid place-items-center bg-ate-bg-page px-6">
        <ErrorState
          title={
            error?.status === 404
              ? "Este negocio no existe o no está disponible."
              : "No pudimos cargar el negocio."
          }
          description={
            error?.status === 404
              ? "Puede que haya cerrado o que el enlace ya no esté activo."
              : error?.message || "Revisa tu conexión e intenta de nuevo."
          }
          onRetry={error?.status === 404 ? undefined : refetch}
          action={
            <button
              type="button"
              onClick={goBack}
              className="rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target"
            >
              Volver
            </button>
          }
          plain
        />
      </div>
    );
  }

  const { business } = data;
  const fulfillmentMode =
    business.fulfillment_mode || (business.delivery_enabled ? "both" : "pickup");
  const menuOnly = fulfillmentMode === "menu_only" || business.orders_enabled === false;
  const showDelivery = fulfillmentMode === "delivery" || fulfillmentMode === "both";
  const showPickup = fulfillmentMode === "pickup" || fulfillmentMode === "both";
  const menuImages = business.menu_images || [];
  const catalogImages = business.catalog_images_enabled !== false;
  const cartHere = cart.businessId === business.id && cart.count > 0;
  const whatsapp = catalogRequestLink(business.name);

  return (
    <div className={`min-h-screen bg-ate-bg-page ${cartHere ? "pb-[calc(7rem+env(safe-area-inset-bottom,0px))]" : "pb-10"}`}>
      <div className="relative">
        <div className="h-44 bg-ate-bg-badge">
          {business.banner ? (
            <img src={business.banner} alt="" className="w-full h-full object-cover"  decoding="async" />
          ) : (
            <span className="grid place-items-center h-full text-ate-text-hint">
              <Store size={24} />
            </span>
          )}
        </div>
        <BusinessLogo
          logo={business.logo}
          className="absolute left-1/2 -translate-x-1/2 -bottom-10 w-20 h-20 rounded-full border-4 border-ate-bg-page shadow-ate-modal"
          iconSize={26}
          iconClassName="text-ate-text-hint"
        />
      </div>

      <div className="px-4 pt-14 animate-fade-slide-up text-center">
        <h1 className="text-ate-xl font-bold text-ate-text-primary m-0">{business.name}</h1>

        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
          <span
            className={`rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold text-white ${
              business.is_open ? "bg-ate-green" : "bg-ate-black"
            }`}
          >
            {business.is_open ? "Abierto" : "Cerrado"}
          </span>
          <BusinessHours
            hours={business.hours}
            timezone={business.timezone}
            open={hoursOpen}
            onToggle={() => setHoursOpen((value) => !value)}
          />
          {business.distance_km !== null && (
            <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
              <MapPin size={12} /> a {business.distance_km} km
            </span>
          )}
          {business.reputation_exempt && (
            <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber border border-ate-amber/40">
              Sin límite de reputación
            </span>
          )}
        </div>

        {showDelivery && business.delivery_time_estimate && (
          <p className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-bg-badge border border-ate-border px-2.5 py-1 text-ate-2xs font-semibold text-ate-text-secondary mt-2 mb-0">
            <Clock size={12} /> Tiempo de entrega: {business.delivery_time_estimate}
          </p>
        )}

        {(showDelivery || showPickup) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
            {showDelivery && (
              <span className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-bg-badge border border-ate-border px-2.5 py-1 text-ate-2xs font-semibold text-ate-text-secondary">
                <Truck size={12} /> Domicilio del negocio
                {Number(business.delivery_fee) > 0
                  ? ` · ${formatPrice(business.delivery_fee)}`
                  : ""}
              </span>
            )}
            {showPickup && (
              <span className="inline-flex items-center gap-1 rounded-ate-pill bg-ate-bg-badge border border-ate-border px-2.5 py-1 text-ate-2xs font-semibold text-ate-text-secondary">
                <Store size={12} /> Recoger en tienda
              </span>
            )}
          </div>
        )}

        {hoursOpen && (
          <BusinessHoursWeek hours={business.hours} timezone={business.timezone} />
        )}

        {business.description && (
          <p className="text-ate-sm text-ate-text-secondary mt-3 mb-0">{business.description}</p>
        )}

        {business.address?.street && (
          <p className="flex items-center justify-center gap-1 text-ate-2xs text-ate-text-hint mt-2 mb-0">
            <MapPin size={12} />
            {[business.address.street, business.address.ext_num, business.address.colonia, business.address.city]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}

        {business.profile_status === "community" && (
          <div className="rounded-ate-lg bg-ate-amber-bg border border-ate-amber/40 p-3 mt-3 text-left">
            <p className="m-0 text-ate-xs font-semibold text-ate-text-primary">
              Recomendado por la comunidad · Sin reclamar
            </p>
            <p className="m-0 mt-0.5 text-ate-2xs text-ate-text-secondary">
              Este perfil lo agregaron usuarios. Si eres el dueño, reclámalo para actualizarlo.
            </p>
          </div>
        )}

        {menuOnly && (
          <div className="rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-3 text-left">
            <p className="text-ate-xs text-ate-text-secondary m-0">{BUSINESS_MENU_ONLY_MESSAGE}</p>
          </div>
        )}

      </div>

      <div className="px-4">
        <MarketBusinessSummary businessId={business.id} />

        {menuImages.length > 0 && (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={`Ver menú de ${business.name}`}
            className="mt-4 block w-full overflow-hidden rounded-ate-lg border border-ate-border bg-ate-bg-card p-0 text-left"
          >
            <span className="relative block h-32 bg-ate-bg-badge">
              <img
                src={menuImages[0].image}
                alt=""
                className="h-full w-full object-cover object-top"
                loading="lazy"
                decoding="async"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-ate-ink p-3">
                <span className="inline-flex items-center gap-1.5 text-ate-sm font-bold text-white">
                  <BookOpen size={16} /> Ver menú
                </span>
                <span className="rounded-ate-pill bg-ate-bg-card px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-primary">
                  {menuImages.length} {menuImages.length === 1 ? "página" : "páginas"}
                </span>
              </span>
            </span>
            <span className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="text-ate-2xs text-ate-text-hint">
                Consulta o descarga el menú del negocio
              </span>
              <ChevronRight size={16} className="shrink-0 text-ate-text-hint" />
            </span>
          </button>
        )}

        {business.orders_paused ? (
          <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
            <AlertTriangle size={16} className="text-ate-amber shrink-0 mt-0.5" />
            <p className="text-ate-xs text-ate-text-secondary m-0">{BUSINESS_PAUSED_MESSAGE}</p>
          </div>
        ) : (
          !business.is_open && (
            <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
              <AlertTriangle size={16} className="text-ate-amber shrink-0 mt-0.5" />
              <p className="text-ate-xs text-ate-text-secondary m-0">
                El negocio está cerrado ahora mismo. Puedes agregar productos al carrito, pero no
                podrás confirmar tu pedido hasta que abra.
              </p>
            </div>
          )
        )}

        {needsAddress && (
          <button
            type="button"
            onClick={openAddressRegistration}
            className="w-full text-left flex items-start gap-2.5 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4"
          >
            <MapPin size={16} className="text-ate-text-primary shrink-0 mt-0.5" />
            <span className="flex-1 min-w-0">
              <span className="block text-ate-xs font-semibold text-ate-text-primary">
                {isLoggedIn ? "Agrega tu domicilio y ubicación" : "Inicia sesión para pedir"}
              </span>
              <span className="block text-ate-2xs text-ate-text-secondary mt-0.5">
                {isLoggedIn ? ADDRESS_REQUIRED_NOTICE : ADDRESS_REQUIRED_GUEST_NOTICE}
              </span>
            </span>
            <ChevronRight size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          </button>
        )}

        <div className="flex gap-1.5 overflow-x-auto pb-1 -ml-4 pl-4 pr-2 mt-4">
          {grouped.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveCategory("")}
                className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
                  !activeCategory
                    ? "bg-ate-ink text-white border-ate-black"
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
                  aria-label={group.isUncategorized ? "Sin categoría" : undefined}
                  className={`shrink-0 rounded-ate-pill text-ate-2xs font-semibold border ${
                    group.isUncategorized ? "grid place-items-center w-7 h-7 p-0" : "px-3 py-1.5"
                  } ${
                    activeCategory === String(group.id)
                      ? "bg-ate-ink text-white border-ate-black"
                      : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                  }`}
                >
                  {group.isUncategorized ? <Shapes size={14} aria-hidden="true" /> : group.name}
                </button>
              ))}
            </>
          )}
        </div>

        {!activeCategory && groupings.length > 0 && (
          <section className="mt-4">
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4">
              {groupings.map((grouping) => (
                <button
                  key={grouping.id}
                  type="button"
                  onClick={() => setPickerGrouping(grouping)}
                  className="shrink-0 w-40 text-left rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden p-0"
                >
                  <span className="block h-24 bg-ate-bg-badge">
                    {grouping.image ? (
                      <img src={grouping.image} alt="" loading="lazy" className="w-full h-full object-cover"  decoding="async" />
                    ) : (
                      <span className="grid place-items-center h-full text-ate-text-hint text-ate-2xs">
                        {grouping.name}
                      </span>
                    )}
                  </span>
                  <span className="block p-2.5">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary line-clamp-2 leading-tight">
                      {grouping.name}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint mt-1">
                      {grouping.products.length} opciones
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="mt-4 space-y-5">
          {visible.map((group) => (
            <section key={group.id}>
              {group.isUncategorized ? (
                <h2 className="flex items-center text-ate-text-primary m-0 mb-2" aria-label="Sin categoría">
                  <Shapes size={16} aria-hidden="true" />
                </h2>
              ) : (
                <h2
                  className={
                    catalogImages
                      ? "text-ate-sm font-bold text-ate-text-primary m-0 mb-2"
                      : "font-ate-display text-ate-md font-bold text-ate-text-primary m-0 mb-2 border-b border-ate-border pb-1.5"
                  }
                >
                  {group.name}
                </h2>
              )}
              <ul className="list-none p-0 m-0 grid grid-cols-2 gap-3">
                {group.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    paused={business.orders_paused || menuOnly}
                    showImage={catalogImages}
                    onOpen={() => setSheetProduct(product)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>

        {whatsapp && (
          <div className="mt-5 flex justify-center">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="ue-touch-target inline-flex items-center justify-center gap-2 rounded-ate-pill border border-ate-border bg-ate-bg-card px-4 py-2.5 text-ate-sm font-semibold text-ate-text-primary no-underline"
            >
              <MessageCircle size={16} aria-hidden="true" /> Pedir por WhatsApp
            </a>
          </div>
        )}

        <BusinessSocialPanel business={business} />

        <CatalogRequestNotice business={business} />

        <div className="mt-6 text-left">
          {business.consent_status === "approved" ? (
            <p className="m-0 inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold text-ate-text-secondary">
              <BadgeCheck size={14} className="text-ate-green" />
              Comercio aliado · información autorizada por el negocio
            </p>
          ) : business.consent_status === "pending" ? (
            <div className="flex items-start gap-2 rounded-ate-lg border border-ate-border bg-ate-bg-badge p-3">
              <Clock size={16} className="mt-0.5 shrink-0 text-ate-text-hint" />
              <p className="m-0 text-ate-xs text-ate-text-secondary">
                Reclamo en revisión. Te contactaremos para verificar la información del negocio.
              </p>
            </div>
          ) : (
            <div className="rounded-ate-lg border border-ate-border bg-ate-bg-badge p-3">
              <div className="flex items-start gap-2">
                <Info size={16} className="mt-0.5 shrink-0 text-ate-text-hint" />
                <div>
                  <p className="m-0 text-ate-xs font-semibold text-ate-text-primary">
                    Perfil del negocio
                  </p>
                  <p className="m-0 mt-0.5 text-ate-2xs text-ate-text-secondary">
                    La información de este perfil es pública. Si eres el dueño o representante,
                    reclámalo para mantenerla al día.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClaimOpen(true)}
                className="mt-2 w-full ue-touch-target rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white"
              >
                Reclamar perfil
              </button>
            </div>
          )}
        </div>
      </div>

      {cartHere && (
        <Link
          to="/carrito"
          className="fixed bottom-0 inset-x-0 z-40 max-w-[480px] mx-auto bg-ate-ink text-white px-4 pt-3 ue-safe-bottom flex items-center justify-between no-underline"
        >
          <span className="text-ate-sm font-semibold">
            {cart.count % 1 === 0 ? cart.count : cart.count.toFixed(1)} artículos ·{" "}
            {formatPrice(cart.subtotal)}
          </span>
          <span className="inline-flex items-center gap-2 text-ate-sm font-bold">
            Ver carrito <ShoppingCart size={18} />
          </span>
        </Link>
      )}

      {pickerGrouping && (
        <GroupingPicker
          grouping={pickerGrouping}
          products={pickerGrouping.products}
          onSelect={handlePickerSelect}
          onClose={() => setPickerGrouping(null)}
        />
      )}

      {sheetProduct && (
        <ProductSheet
          product={sheetProduct}
          maxItems={cart.maxItems ?? null}
          onClose={() => setSheetProduct(null)}
          onConfirm={handleSheetConfirm}
        />
      )}

      {addressWizardOpen && (
        <AddressWizard
          open={addressWizardOpen}
          address={addressToComplete}
          onClose={() => setAddressWizardOpen(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["addresses"] });
            setAddressWizardOpen(false);
          }}
        />
      )}

      {menuOpen && menuImages.length > 0 && (
        <BusinessMenuModal
          business={business}
          images={menuImages}
          onClose={() => setMenuOpen(false)}
        />
      )}

      <ClaimBusinessModal
        open={claimOpen}
        business={business}
        onClose={() => setClaimOpen(false)}
        onSubmitted={() =>
          queryClient.invalidateQueries({ queryKey: ["storefront", "business", slug] })
        }
      />
    </div>
  );
};

export default BusinessPage;
