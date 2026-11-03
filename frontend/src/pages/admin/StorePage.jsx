import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, EyeOff, ImagePlus } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { downloadImage } from "../../services/upload.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";
import { slugify } from "../../utils/slug.js";
import { formatPrice } from "../../utils/units.js";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const StorePage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const logoRef = useRef(null);
  const bannerRef = useRef(null);

  const published = business.active !== false;
  const publicationPending = published === false && Boolean(business.publication_requested_at);
  const [paused, setPaused] = useState(business.orders_paused === true);
  const [saving, setSaving] = useState(false);
  const [catalogImages, setCatalogImages] = useState(business.catalog_images_enabled !== false);
  const [savingCatalogImages, setSavingCatalogImages] = useState(false);

  const initialBrand = {
    name: business.name || "",
    description: business.description || "",
    category: business.category || "",
  };
  const [name, setName] = useState(initialBrand.name);
  const [description, setDescription] = useState(initialBrand.description);
  const [category, setCategory] = useState(initialBrand.category);
  const [brandBaseline, setBrandBaseline] = useState(initialBrand);
  const [logo, setLogo] = useState(business.logo || "");
  const [banner, setBanner] = useState(business.banner || "");
  const [uploadingBrand, setUploadingBrand] = useState("");

  const [slug, setSlug] = useState(business.slug || "");
  const [urlBaseline, setUrlBaseline] = useState(business.slug || "");
  const [urlError, setUrlError] = useState("");

  const initialShipping = {
    estimate: business.delivery_time_estimate || "",
  };
  const [shippingEstimate, setShippingEstimate] = useState(initialShipping.estimate);
  const [shippingBaseline, setShippingBaseline] = useState(initialShipping);

  const initialDirect = {
    enabled: business.direct_sales_enabled === true,
    mode: business.direct_delivery_mode || "fixed",
    fixedFee: String(business.direct_delivery_fixed_fee ?? 0),
    blockMeters: String(business.direct_delivery_block_meters ?? 100),
    blockPrice: String(business.direct_delivery_block_price ?? 4),
    maxDistance:
      business.direct_delivery_max_distance_km === null ||
      business.direct_delivery_max_distance_km === undefined
        ? ""
        : String(business.direct_delivery_max_distance_km),
    estimate: business.direct_delivery_time_estimate || "",
    pickupEnabled: business.pickup_enabled === true,
  };
  const [directEnabled, setDirectEnabled] = useState(initialDirect.enabled);
  const [directMode, setDirectMode] = useState(initialDirect.mode);
  const [directFixedFee, setDirectFixedFee] = useState(initialDirect.fixedFee);
  const [directBlockMeters, setDirectBlockMeters] = useState(initialDirect.blockMeters);
  const [directBlockPrice, setDirectBlockPrice] = useState(initialDirect.blockPrice);
  const [directMaxDistance, setDirectMaxDistance] = useState(initialDirect.maxDistance);
  const [directEstimate, setDirectEstimate] = useState(initialDirect.estimate);
  const [pickupEnabled, setPickupEnabled] = useState(initialDirect.pickupEnabled);
  const [requesting, setRequesting] = useState(false);
  const [savingChanges, setSavingChanges] = useState(false);
  const [directBaseline, setDirectBaseline] = useState(initialDirect);

  const brandValues = { name, description, category };
  const brandHasChanges = JSON.stringify(brandValues) !== JSON.stringify(brandBaseline);

  const directValues = {
    enabled: directEnabled,
    mode: directMode,
    fixedFee: directFixedFee,
    blockMeters: directBlockMeters,
    blockPrice: directBlockPrice,
    maxDistance: directMaxDistance,
    estimate: directEstimate,
    pickupEnabled,
  };
  const directHasChanges = JSON.stringify(directValues) !== JSON.stringify(directBaseline);
  const shippingHasChanges = shippingEstimate !== shippingBaseline.estimate;
  const urlHasChanges = slug !== urlBaseline;
  const hasChanges = brandHasChanges || directHasChanges || shippingHasChanges || urlHasChanges;
  const canApply =
    (!brandHasChanges || Boolean(name.trim())) && (!urlHasChanges || Boolean(slug));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });

  const selfFulfillmentStatus = business.self_fulfillment_status || "disabled";
  const canSelfFulfill = selfFulfillmentStatus === "approved";

  const { data: commission } = useQuery({
    queryKey: ["admin", business.id, "commission"],
    queryFn: () => adminService.getCommission(business.id),
    enabled: selfFulfillmentStatus !== "disabled",
  });

  const requestSelfFulfillment = async () => {
    setRequesting(true);
    try {
      await adminService.requestSelfFulfillment(business.id);
      refresh();
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push("Solicitud de tienda independiente enviada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setRequesting(false);
    }
  };

  const uploadBrand = async (type, file) => {
    if (!file) return;
    setUploadingBrand(type);
    try {
      const result =
        type === "logo"
          ? await adminService.uploadLogo(business.id, file)
          : await adminService.uploadBanner(business.id, file);
      if (type === "logo") setLogo(result.url);
      else setBanner(result.url);
      refresh();
      push("Imagen actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setUploadingBrand("");
    }
  };

  const downloadBrand = async (type) => {
    const url = type === "logo" ? logo : banner;
    if (!url) return;
    try {
      await downloadImage(url, `${business.slug}-${type}`);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const setActive = async (active) => {
    const nextPaused = !active;
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { orders_paused: nextPaused });
      setPaused(nextPaused);
      refresh();
      push(
        nextPaused
          ? "Tienda pausada: no recibirá pedidos"
          : "Tienda activa: ya recibe pedidos",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const setCatalogImagesEnabled = async (enabled) => {
    setSavingCatalogImages(true);
    try {
      await adminService.updateBusiness(business.id, { catalog_images_enabled: enabled });
      setCatalogImages(enabled);
      refresh();
      queryClient.invalidateQueries({ queryKey: ["storefront"] });
      push(
        enabled
          ? "Catálogo con imágenes"
          : "Catálogo sin imágenes: solo nombre y precio",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSavingCatalogImages(false);
    }
  };

  const applyChanges = async () => {
    const payload = {};

    let appliedBrand = null;
    if (brandHasChanges) {
      if (!name.trim()) {
        push("El nombre es requerido", "error");
        return;
      }
      appliedBrand = {
        name: name.trim(),
        description,
        category: category || "",
      };
      payload.name = appliedBrand.name;
      payload.description = appliedBrand.description;
      payload.category = appliedBrand.category || null;
    }

    if (urlHasChanges) {
      if (!slug) {
        setUrlError("La URL es requerida");
        return;
      }
      payload.slug = slug;
    }

    let appliedShipping = null;
    if (shippingHasChanges) {
      payload.delivery_time_estimate = shippingEstimate;
      appliedShipping = { estimate: shippingEstimate };
    }

    let appliedDirect = null;
    if (directHasChanges) {
      const parsedFixedFee = Number(directFixedFee);
      if (!Number.isFinite(parsedFixedFee) || parsedFixedFee < 0 || parsedFixedFee > 10000) {
        return push("La tarifa fija de la tienda debe estar entre 0 y 10000", "error");
      }
      const parsedBlockMeters = Number(directBlockMeters);
      if (
        !Number.isInteger(parsedBlockMeters) ||
        parsedBlockMeters < 1 ||
        parsedBlockMeters > 10000
      ) {
        return push("El tamaño del bloque de la tienda debe ser un entero entre 1 y 10000", "error");
      }
      const parsedBlockPrice = Number(directBlockPrice);
      if (!Number.isFinite(parsedBlockPrice) || parsedBlockPrice < 0 || parsedBlockPrice > 10000) {
        return push("El precio del bloque de la tienda debe estar entre 0 y 10000", "error");
      }
      const parsedDirectMax = directMaxDistance === "" ? null : Number(directMaxDistance);
      if (
        parsedDirectMax !== null &&
        (!Number.isFinite(parsedDirectMax) || parsedDirectMax < 0 || parsedDirectMax > 999)
      ) {
        return push("El rango de entrega de la tienda debe estar entre 0 y 999 km", "error");
      }

      payload.direct_sales_enabled = directEnabled;
      payload.direct_delivery_mode = directMode;
      payload.direct_delivery_fixed_fee = parsedFixedFee;
      payload.direct_delivery_block_meters = parsedBlockMeters;
      payload.direct_delivery_block_price = parsedBlockPrice;
      payload.direct_delivery_max_distance_km = parsedDirectMax;
      payload.direct_delivery_time_estimate = directEstimate;
      payload.pickup_enabled = pickupEnabled;
      appliedDirect = { ...directValues };
    }

    setUrlError("");
    setSavingChanges(true);
    try {
      await adminService.updateBusiness(business.id, payload);
      refresh();
      if (appliedBrand) {
        setName(appliedBrand.name);
        setDescription(appliedBrand.description);
        setCategory(appliedBrand.category);
        setBrandBaseline(appliedBrand);
      }
      if (urlHasChanges) setUrlBaseline(slug);
      if (appliedShipping) setShippingBaseline(appliedShipping);
      if (appliedDirect) setDirectBaseline(appliedDirect);
      const changed = [
        brandHasChanges,
        urlHasChanges,
        shippingHasChanges,
        directHasChanges,
      ].filter(Boolean).length;
      push(
        changed > 1
          ? "Tienda actualizada"
          : brandHasChanges
          ? "Marca actualizada"
          : urlHasChanges
          ? "URL actualizada"
          : shippingHasChanges
          ? "Envíos actualizados"
          : "Venta directa actualizada",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSavingChanges(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Tienda</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              {paused
                ? "No acepta pedidos. Tus clientes la ven como cerrada."
                : "Acepta pedidos según tu horario."}
            </p>
          </div>
          <Toggle
            active={!paused}
            onToggle={setActive}
            disabled={saving || !published}
            label="Tienda activa"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
          Pausa tu tienda si sales de vacaciones o no puedes atender pedidos: sigue visible y
          volverá a recibir pedidos al reactivarla.
        </p>
      </div>

      {!published && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
          <EyeOff size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            {publicationPending
              ? "Tu tienda está en revisión. Cuando Aytencargo la publique aparecerá en la plataforma y podrá recibir pedidos."
              : "Tu tienda no está publicada: no aparece en la plataforma ni acepta pedidos. Solicita la activación desde el aviso superior."}
          </p>
        </div>
      )}

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Catálogo</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              Elige cómo se muestran tus productos en la página pública.
            </p>
          </div>
          <Toggle
            active={catalogImages}
            onToggle={setCatalogImagesEnabled}
            disabled={savingCatalogImages}
            label="Usar imágenes en el catálogo"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
          {catalogImages
            ? "Los productos muestran su foto. Ideal si tienes imagen de todo el catálogo."
            : "Los productos se muestran solo con nombre y precio, agrupados por categoría. Ideal para estandarizar el catálogo cuando faltan fotos."}
        </p>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Marca</h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Así se presenta tu negocio ante los clientes.
        </p>

        <button
          type="button"
          onClick={() => bannerRef.current?.click()}
          className="relative block w-full h-32 rounded-ate-lg overflow-hidden border border-dashed border-ate-border bg-ate-bg-badge mt-4"
          aria-label="Subir banner"
        >
          {banner ? (
            <img src={banner} alt="" className="w-full h-full object-cover" decoding="async" />
          ) : (
            <span className="grid place-items-center h-full text-ate-text-hint">
              <ImagePlus size={24} />
            </span>
          )}
          {uploadingBrand === "banner" && (
            <span className="absolute inset-0 grid place-items-center bg-ate-overlay text-white text-ate-xs">
              Subiendo…
            </span>
          )}
        </button>
        <input
          ref={bannerRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => uploadBrand("banner", e.target.files?.[0])}
        />
        <div className="flex items-center justify-between gap-3 mt-1.5 mb-4">
          <p className="text-ate-2xs text-ate-text-hint m-0">
            Banner (cualquier resolución, se optimiza)
          </p>
          {banner && (
            <button
              type="button"
              onClick={() => downloadBrand("banner")}
              className="shrink-0 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none p-0 cursor-pointer ue-touch-target"
            >
              <Download size={14} /> Descargar
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 mb-5">
          <button
            type="button"
            onClick={() => logoRef.current?.click()}
            className="relative grid place-items-center w-20 h-20 shrink-0 rounded-full overflow-hidden border border-dashed border-ate-border"
            aria-label="Subir logo"
          >
            <BusinessLogo
              logo={logo}
              className="w-full h-full"
              iconSize={20}
              iconClassName="text-ate-text-hint"
            />
            {uploadingBrand === "logo" && (
              <span className="absolute inset-0 grid place-items-center bg-ate-overlay text-white text-ate-2xs">
                …
              </span>
            )}
          </button>
          <input
            ref={logoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => uploadBrand("logo", e.target.files?.[0])}
          />
          <div>
            <span className="block text-ate-sm font-semibold text-ate-text-primary">Logo</span>
            <span className="block text-ate-2xs text-ate-text-hint">
              Toca para {logo ? "cambiar" : "subir"} el logo del negocio.
            </span>
            {logo && (
              <button
                type="button"
                onClick={() => downloadBrand("logo")}
                className="mt-1 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none p-0 cursor-pointer ue-touch-target"
              >
                <Download size={12} /> Descargar logo
              </button>
            )}
          </div>
        </div>

        <label className="block mb-4">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <label className="block mb-5">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
          <textarea
            className={`${inputClass} h-24 py-2 resize-none`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Cuéntale a tus clientes qué ofreces…"
          />
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría</span>
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Sin categoría</option>
            {BUSINESS_CATEGORIES.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <label className="block">
          <span className="block text-ate-sm font-semibold text-ate-text-primary mb-1.5">
            URL de la tienda
          </span>
          <input
            className={inputClass}
            value={slug}
            onChange={(e) => {
              setSlug(slugify(e.target.value));
              setUrlError("");
            }}
            placeholder="mi-negocio"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            aytencargo.com/{slug || "slug"}
          </span>
        </label>
        {urlError && <p className="text-ate-sm text-ate-red mt-2 mb-0">{urlError}</p>}
      </div>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
          Envíos con Aytencargo
        </h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Configuración de entrega cuando el pedido lo reparte Aytencargo.
        </p>

        <label className="block mt-4">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Tiempo de entrega estimado
          </span>
          <input
            className={inputClass}
            type="text"
            maxLength={120}
            value={shippingEstimate}
            onChange={(e) => setShippingEstimate(e.target.value)}
            placeholder="Ej. 30-45 min o puede tardar más de lo habitual"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Se muestra a tus clientes al pedir para avisarles que la entrega puede tardar.
          </span>
        </label>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
          Tienda independiente
        </h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Para entregar por tu cuenta o permitir recoger en tienda necesitas la aprobación de
          Aytencargo. En esas ventas el cliente no paga comisión y tú pagas 5% sobre el subtotal.
        </p>

        <div className="mt-3 rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
          <span className="block text-ate-2xs font-semibold text-ate-text-secondary">
            Estado
          </span>
          <span className="block text-ate-sm font-bold text-ate-text-primary mt-0.5">
            {selfFulfillmentStatus === "approved"
              ? "Aprobada"
              : selfFulfillmentStatus === "requested"
              ? "Solicitud pendiente"
              : selfFulfillmentStatus === "suspended"
              ? "Suspendida"
              : "No solicitada"}
          </span>
          {selfFulfillmentStatus === "disabled" && (
            <button
              type="button"
              onClick={requestSelfFulfillment}
              disabled={requesting}
              className="mt-2 rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 py-1.5 disabled:opacity-50"
            >
              {requesting ? "Enviando…" : "Solicitar tienda independiente"}
            </button>
          )}
          {selfFulfillmentStatus === "requested" && (
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              Un administrador de Aytencargo revisará tu solicitud.
            </span>
          )}
          {selfFulfillmentStatus === "suspended" && (
            <span className="block text-ate-2xs text-ate-red mt-1">
              Entrega propia y pickup desactivados
              {business.fulfillment_suspended_reason === "commission_overdue"
                ? " por saldo vencido."
                : " por decisión de Aytencargo."}
            </span>
          )}
          {business.commission_blocked && (
            <span className="block text-ate-2xs text-ate-red mt-1">
              Cuenta suspendida por comisión pendiente de pago.
            </span>
          )}
          {commission && Number(commission.balance) > 0 && (
            <span className="mt-1 block text-ate-2xs text-ate-text-secondary">
              Saldo pendiente:{" "}
              <strong className="text-ate-text-primary">
                {formatPrice(commission.balance)}
              </strong>
              {Number(commission.overdue) > 0 && (
                <span className="text-ate-red"> · vencido {formatPrice(commission.overdue)}</span>
              )}
            </span>
          )}
          {commission && Number(commission.balance) < 0 && (
            <span className="mt-1 block text-ate-2xs text-ate-green">
              Saldo a favor: {formatPrice(commission.credit)}
            </span>
          )}
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
              Venta directa y pickup
            </h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              El cliente podrá elegir entre la entrega de Aytencargo, la entrega directa de la
              tienda o recoger en tienda. La comisión de Aytencargo se cobra igual en ambos
              canales: sobre el subtotal de productos y al cumplidor.
            </p>
          </div>
          <Toggle
            active={directEnabled}
            onToggle={setDirectEnabled}
            disabled={!canSelfFulfill}
            label="Venta directa activa"
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-ate-xs font-medium text-ate-text-secondary">
              Recoger en tienda
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">
              El cliente paga al recoger y no se calcula envío.
            </span>
          </div>
          <Toggle
            active={pickupEnabled}
            onToggle={setPickupEnabled}
            disabled={!canSelfFulfill}
            label="Recoger en tienda activo"
          />
        </div>
        {!canSelfFulfill && (
          <p className="text-ate-2xs text-ate-amber mt-2 mb-0">
            Necesitas la aprobación de tienda independiente para activar estas opciones.
          </p>
        )}

        {directEnabled && (
          <>
            <div className="mt-4 mb-3">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                Forma de cobrar el envío
              </span>
              <div className="flex gap-2">
                {[
                  { value: "fixed", label: "Monto fijo" },
                  { value: "blocks", label: "Bloques de distancia" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDirectMode(option.value)}
                    className={`px-3 py-2 rounded-ate-pill text-ate-2xs font-semibold border ${
                      directMode === option.value
                        ? "bg-ate-ink text-white border-ate-black"
                        : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {directMode === "fixed" ? (
              <label className="block mb-3">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Precio de envío ($)
                </span>
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="10000"
                  step="0.5"
                  inputMode="decimal"
                  value={directFixedFee}
                  onChange={(e) => setDirectFixedFee(e.target.value)}
                />
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-3 mb-3">
                <label className="block">
                  <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                    Tamaño del bloque (m)
                  </span>
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="10000"
                    step="1"
                    inputMode="numeric"
                    value={directBlockMeters}
                    onChange={(e) => setDirectBlockMeters(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                    Precio por bloque ($)
                  </span>
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    max="10000"
                    step="0.5"
                    inputMode="decimal"
                    value={directBlockPrice}
                    onChange={(e) => setDirectBlockPrice(e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Rango de entrega (km)
                </span>
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="999"
                  step="0.1"
                  inputMode="decimal"
                  value={directMaxDistance}
                  onChange={(e) => setDirectMaxDistance(e.target.value)}
                  placeholder="Sin límite"
                />
                <span className="block text-ate-2xs text-ate-text-hint mt-1">
                  Vacío = sin límite de distancia.
                </span>
              </label>
              <label className="block">
                <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                  Tiempo estimado
                </span>
                <input
                  className={inputClass}
                  type="text"
                  maxLength={120}
                  value={directEstimate}
                  onChange={(e) => setDirectEstimate(e.target.value)}
                  placeholder="Ej. 20-30 min"
                />
              </label>
            </div>
          </>
        )}
      </section>

      <ApplyChangesBar
        visible={hasChanges}
        saving={savingChanges}
        disabled={!canApply}
        onApply={applyChanges}
      />
    </div>
  );
};

export default StorePage;
