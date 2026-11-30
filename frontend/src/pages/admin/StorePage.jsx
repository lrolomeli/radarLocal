import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Download, EyeOff, ImagePlus, MessageCircle, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { adminService } from "../../services/adminService.js";
import { downloadImage } from "../../services/upload.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";
import { slugify } from "../../utils/slug.js";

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

  const initialMode =
    business.fulfillment_mode ||
    (business.delivery_enabled ? "both" : business.pickup_enabled === false ? "menu_only" : "pickup");
  const initialDelivery = {
    fulfillmentMode: initialMode,
    deliveryFee: String(Number(business.delivery_fee) || 0),
    deliveryMinOrder: String(Number(business.delivery_min_order) || 0),
    deliveryNotes: business.delivery_notes || "",
  };
  const [fulfillmentMode, setFulfillmentMode] = useState(initialDelivery.fulfillmentMode);
  const [deliveryFee, setDeliveryFee] = useState(initialDelivery.deliveryFee);
  const [deliveryMinOrder, setDeliveryMinOrder] = useState(initialDelivery.deliveryMinOrder);
  const [deliveryNotes, setDeliveryNotes] = useState(initialDelivery.deliveryNotes);
  const [savingChanges, setSavingChanges] = useState(false);
  const [deliveryBaseline, setDeliveryBaseline] = useState(initialDelivery);
  const [copied, setCopied] = useState(false);

  const brandValues = { name, description, category };
  const brandHasChanges = JSON.stringify(brandValues) !== JSON.stringify(brandBaseline);

  const deliveryValues = {
    fulfillmentMode,
    deliveryFee: String(Number(deliveryFee) || 0),
    deliveryMinOrder: String(Number(deliveryMinOrder) || 0),
    deliveryNotes,
  };
  const deliveryHasChanges =
    JSON.stringify(deliveryValues) !== JSON.stringify(deliveryBaseline);
  const shippingHasChanges = shippingEstimate !== shippingBaseline.estimate;
  const urlHasChanges = slug !== urlBaseline;
  const hasChanges = brandHasChanges || deliveryHasChanges || shippingHasChanges || urlHasChanges;
  const canApply =
    (!brandHasChanges || Boolean(name.trim())) && (!urlHasChanges || Boolean(slug));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });

  const storeUrl = `${window.location.origin}/${slug || business.slug}`;
  const shareText = `Pide en ${name || business.name}: ${storeUrl}`;
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(storeUrl, { width: 320, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [storeUrl]);

  const copyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      push("Enlace copiado", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      push("No se pudo copiar el enlace", "error");
    }
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
  };

  const shareSnippet = `<a href="${storeUrl}">Pedir en línea</a>`;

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

    let appliedDelivery = null;
    if (deliveryHasChanges) {
      if (!fulfillmentMode) {
        return push("Elige un modo de venta", "error");
      }
      const fee = Number(deliveryFee);
      const minOrder = Number(deliveryMinOrder);
      if (!Number.isFinite(fee) || fee < 0) {
        return push("El costo de envío debe ser un número mayor o igual a 0", "error");
      }
      if (!Number.isFinite(minOrder) || minOrder < 0) {
        return push("El pedido mínimo debe ser un número mayor o igual a 0", "error");
      }
      payload.fulfillment_mode = fulfillmentMode;
      payload.delivery_fee = fee;
      payload.delivery_min_order = minOrder;
      payload.delivery_notes = deliveryNotes;
      appliedDelivery = { ...deliveryValues };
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
      if (appliedDelivery) setDeliveryBaseline(appliedDelivery);
      const changed = [
        brandHasChanges,
        urlHasChanges,
        shippingHasChanges,
        deliveryHasChanges,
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
          : "Entrega actualizada",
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
              ? "Tu tienda está pendiente de publicación. Cuando Aytencargo la publique aparecerá en la plataforma y podrá recibir pedidos."
              : "Tu tienda no está publicada: no aparece en la plataforma ni acepta pedidos. Contacta a Aytencargo para publicarla."}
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
            {window.location.host}/{slug || "slug"}
          </span>
        </label>
        {urlError && <p className="text-ate-sm text-ate-red mt-2 mb-0">{urlError}</p>}
      </div>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Comparte tu tienda</h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Usa este enlace en tu página, redes sociales o WhatsApp. Tus clientes pedirán directo
          en tu tienda de Aytencargo.
        </p>

        <div className="mt-3 rounded-ate-md bg-ate-bg-input border border-ate-border p-3">
          <span className="block text-ate-2xs font-semibold text-ate-text-hint">Tu enlace</span>
          <span className="block text-ate-xs text-ate-text-primary break-all mt-0.5">{storeUrl}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyStoreLink}
            className="inline-flex items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-text-primary px-3 py-2.5"
          >
            <Copy size={14} /> {copied ? "Copiado" : "Copiar enlace"}
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            className="inline-flex items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-text-primary px-3 py-2.5"
          >
            <MessageCircle size={14} /> WhatsApp
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Código QR de la tienda"
              className="w-24 h-24 rounded-ate-md border border-ate-border bg-white p-1"
            />
          ) : (
            <span className="grid place-items-center w-24 h-24 rounded-ate-md border border-dashed border-ate-border text-ate-text-hint">
              <QrCode size={24} />
            </span>
          )}
          <div className="min-w-0">
            <span className="block text-ate-xs font-semibold text-ate-text-primary">Código QR</span>
            <span className="block text-ate-2xs text-ate-text-hint">
              Descárgalo para tu local o menú impreso.
            </span>
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`${business.slug}-qr.png`}
                className="mt-1 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link no-underline"
              >
                <Download size={12} /> Descargar QR
              </a>
            )}
          </div>
        </div>

        <div className="mt-3">
          <span className="block text-ate-2xs font-semibold text-ate-text-hint mb-1">
            Botón para tu página web
          </span>
          <code className="block rounded-ate-md bg-ate-bg-badge border border-ate-border p-2 text-ate-2xs text-ate-text-secondary break-all">
            {shareSnippet}
          </code>
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
          Tiempo de entrega
        </h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Se muestra a tus clientes como referencia al pedir.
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
        <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Modo de venta</h2>
        <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
          Elige cómo pueden comprar tus clientes. El domicilio lo entrega el negocio; no hay
          repartidores de Aytencargo.
        </p>

        <label className="block mt-4">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Modo
          </span>
          <select
            className={inputClass}
            value={fulfillmentMode}
            onChange={(event) => setFulfillmentMode(event.target.value)}
          >
            <option value="pickup">Solo recoger en tienda</option>
            <option value="delivery">Solo domicilio (entrega propia)</option>
            <option value="both">Pickup y domicilio</option>
            <option value="menu_only">Solo menú (sin pedidos)</option>
          </select>
        </label>

        {fulfillmentMode === "menu_only" ? (
          <p className="text-ate-2xs text-ate-text-hint mt-3 mb-0">
            El negocio solo muestra su menú. Los clientes podrán verlo, pero no hacer pedidos.
          </p>
        ) : (
          <p className="text-ate-2xs text-ate-text-hint mt-3 mb-0">
            {fulfillmentMode === "pickup"
              ? "El cliente recoge y paga en tienda. No se cobra envío."
              : "El negocio prepara y entrega el pedido. El envío se suma al total."}
          </p>
        )}

        {(fulfillmentMode === "delivery" || fulfillmentMode === "both") && (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                Costo de envío
              </span>
              <input
                className={inputClass}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={deliveryFee}
                onChange={(event) => setDeliveryFee(event.target.value)}
                placeholder="0.00"
              />
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                Pedido mínimo para domicilio
              </span>
              <input
                className={inputClass}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={deliveryMinOrder}
                onChange={(event) => setDeliveryMinOrder(event.target.value)}
                placeholder="0.00"
              />
              <span className="block text-ate-2xs text-ate-text-hint mt-1">
                Déjalo en 0 si no hay mínimo.
              </span>
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
                Notas de entrega (opcional)
              </span>
              <textarea
                className={`${inputClass} h-20 py-2 resize-none`}
                maxLength={300}
                value={deliveryNotes}
                onChange={(event) => setDeliveryNotes(event.target.value)}
                placeholder="Ej. entregamos de 10:00 a 19:00, no entramos a fraccionamientos…"
              />
            </label>
          </div>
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
