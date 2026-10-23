import { lazy, Suspense, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Store } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { businessService } from "../../services/businessService.js";
import { adminService } from "../../services/adminService.js";
import { addressService } from "../../services/addressService.js";
import AddressFields from "../../shared/AddressFields.jsx";
import AddressSearch from "../../shared/AddressSearch.jsx";
import HoursEditor from "../../components/hours/HoursEditor.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import Toggle from "../../ui/Toggle.jsx";
import { BUSINESS_ADDRESS_FIELDS } from "../../utils/addressFields.js";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";
import { EMPTY_HOURS } from "../../utils/days.js";
import { slugify } from "../../utils/slug.js";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const initialForm = {
  name: "",
  slug: "",
  category: "",
  description: "",
  delivery_max_distance_km: "0.5",
  delivery_time_estimate: "",
};

const initialAddress = {
  street: "",
  ext_num: "",
  colonia: "",
  city: "",
  zip: "",
  latitude: null,
  longitude: null,
};

const hasValidLocation = (address) => {
  if (address.latitude === null || address.latitude === undefined || address.latitude === "") {
    return false;
  }
  if (address.longitude === null || address.longitude === undefined || address.longitude === "") {
    return false;
  }
  const lat = Number(address.latitude);
  const lng = Number(address.longitude);
  return Boolean(
    String(address.street || "").trim() &&
      String(address.ext_num || "").trim() &&
      Number.isFinite(lat) &&
      Number.isFinite(lng)
  );
};

const pendingLabel = (business) =>
  business.active === false && Boolean(business.publication_requested_at);

const NewBusinessPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { businessRoles, refreshUser } = useAuth();
  const { push } = useToast();
  const bannerRef = useRef(null);
  const logoRef = useRef(null);

  const [form, setForm] = useState(initialForm);
  const [address, setAddress] = useState(initialAddress);
  const [hours, setHours] = useState({ ...EMPTY_HOURS });
  const [timezone, setTimezone] = useState("America/Mexico_City");
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [bannerPreview, setBannerPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pending = businessRoles.some(pendingLabel);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setAddressField = (key, value) => setAddress((current) => ({ ...current, [key]: value }));

  const setName = (value) => {
    setForm((current) => ({
      ...current,
      name: value,
      slug:
        current.slug === "" || current.slug === slugify(current.name)
          ? slugify(value)
          : current.slug,
    }));
  };

  const pickImage = (type, file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (type === "logo") {
      setLogoFile(file);
      setLogoPreview(url);
    } else {
      setBannerFile(file);
      setBannerPreview(url);
    }
  };

  const handleSearchSelect = (fields) => {
    setAddress((current) => ({ ...current, ...fields }));
    if (fields.latitude && fields.longitude) {
      setMapCenter([fields.latitude, fields.longitude]);
    }
  };

  const lookupZipCode = async (cp) => {
    if (!/^\d{5}$/.test(cp || "")) return;
    setCpLoading(true);
    try {
      const res = await addressService.lookupCp(cp);
      const postcodes = res?.data?.postcodes || [];
      if (!postcodes.length) throw new Error("no postcodes");
      const first = postcodes[0];
      setAddress((current) => ({
        ...current,
        city: first.d_ciudad || first.d_mnpio || current.city,
        colonia: "",
      }));
      const names = [...new Set(postcodes.map((p) => p.d_asenta).filter(Boolean))];
      setColonias(names);
      if (names.length === 1) setAddressField("colonia", names[0]);
    } catch {
      setColonias([]);
      push("Código postal no encontrado", "error");
    } finally {
      setCpLoading(false);
    }
  };

  const useGeoLocation = () => {
    if (!navigator.geolocation) return push("Tu navegador no soporta geolocalización", "error");
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setAddress((current) => ({ ...current, latitude, longitude }));
        setMapCenter([latitude, longitude]);
        setGeoLoading(false);
      },
      () => {
        push("No se pudo obtener tu ubicación", "error");
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validate = () => {
    if (!form.name.trim()) return "El nombre del negocio es requerido";
    if (!/^[a-z0-9][a-z0-9-]{1,49}$/.test(form.slug)) {
      return "La URL solo puede tener minúsculas, números y guiones";
    }
    if (!form.category) return "Selecciona una categoría";
    if (!hasValidLocation(address)) {
      return "Completa la ubicación con calle, número y pin en el mapa";
    }
    return null;
  };

  const uploadImages = async (businessId) => {
    const warnings = [];
    if (logoFile) {
      try {
        await adminService.uploadLogo(businessId, logoFile);
      } catch (err) {
        warnings.push(`logo: ${err.message}`);
      }
    }
    if (bannerFile) {
      try {
        await adminService.uploadBanner(businessId, bannerFile);
      } catch (err) {
        warnings.push(`banner: ${err.message}`);
      }
    }
    return warnings;
  };

  const save = async (event) => {
    event.preventDefault();
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }

    setError("");
    setSaving(true);
    try {
      const business = await businessService.createMine({
        name: form.name.trim(),
        slug: form.slug,
        category: form.category,
        description: form.description,
        address,
        hours,
        timezone,
        delivery_max_distance_km: form.delivery_max_distance_km,
        delivery_time_estimate: form.delivery_time_estimate,
      });

      const warnings = await uploadImages(business.id);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      await refreshUser();
      push(
        warnings.length
          ? "Solicitud enviada. Algunas imágenes no se pudieron subir; puedes intentarlo desde el panel."
          : "Solicitud enviada. Revisaremos tu negocio para publicarlo.",
        warnings.length ? "info" : "success",
        8000
      );
      navigate("/cuenta/negocios");
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  if (pending) {
    return (
      <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <Store size={30} className="mx-auto mb-3 text-ate-text-hint" />
          <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">
            Ya tienes una solicitud pendiente
          </h2>
          <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
            Solo puedes tener un negocio en revisión a la vez. Puedes completar sus datos desde
            tu panel o cancelar la solicitud para crear otra.
          </p>
          <Link
            to="/cuenta/negocios"
            className="ue-touch-target inline-flex items-center justify-center rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold px-5 py-3 no-underline"
          >
            Ir a mis negocios
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <h2 className="text-ate-xl font-bold text-ate-text-primary m-0">Nuevo negocio</h2>
      <p className="text-ate-xs text-ate-text-hint mt-1 mb-4">
        Completa los datos. Con nombre, URL, categoría y ubicación ya puedes enviar la solicitud;
        el negocio quedará en revisión hasta que Aytencargo lo publique.
      </p>

      <form onSubmit={save} className="space-y-4">
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex flex-col gap-4">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Datos del negocio</h3>

          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre *</span>
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Frutería Don Pedro"
            />
          </label>

          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">URL *</span>
            <input
              className={inputClass}
              value={form.slug}
              onChange={(e) => setField("slug", slugify(e.target.value))}
              placeholder="fruteria-don-pedro"
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              aytencargo.com/{form.slug || "slug"}
            </span>
          </label>

          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría *</span>
            <select
              className={inputClass}
              value={form.category}
              onChange={(e) => setField("category", e.target.value)}
            >
              <option value="">Selecciona una categoría</option>
              {BUSINESS_CATEGORIES.map((category) => (
                <option key={category.key} value={category.key}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
            <textarea
              className="w-full px-4 py-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong resize-y"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
              placeholder="Cuéntale a tus clientes qué ofreces…"
            />
          </label>
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0 mb-3">Marca</h3>

          <button
            type="button"
            onClick={() => bannerRef.current?.click()}
            className="relative block w-full h-32 rounded-ate-lg overflow-hidden border border-dashed border-ate-border bg-ate-bg-badge"
            aria-label="Subir banner"
          >
            {bannerPreview ? (
              <img src={bannerPreview} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="grid place-items-center h-full text-ate-text-hint">
                <ImagePlus size={22} />
              </span>
            )}
          </button>
          <input
            ref={bannerRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickImage("banner", e.target.files?.[0])}
          />
          <p className="text-ate-2xs text-ate-text-hint mt-1.5 mb-4">Banner del negocio (opcional)</p>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => logoRef.current?.click()}
              className="grid place-items-center w-20 h-20 shrink-0 rounded-full overflow-hidden border border-dashed border-ate-border"
              aria-label="Subir logo"
            >
              <BusinessLogo
                logo={logoPreview}
                className="w-full h-full"
                iconSize={20}
                iconClassName="text-ate-text-hint"
              />
            </button>
            <input
              ref={logoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickImage("logo", e.target.files?.[0])}
            />
            <div>
              <span className="block text-ate-sm font-semibold text-ate-text-primary">Logo</span>
              <span className="block text-ate-2xs text-ate-text-hint">Opcional; se optimiza al subirlo.</span>
            </div>
          </div>
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex flex-col gap-3">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Ubicación *</h3>
          <AddressSearch onSelect={handleSearchSelect} />
          <AddressFields
            values={address}
            onChange={setAddressField}
            colonias={colonias}
            cpLoading={cpLoading}
            onLookupZip={lookupZipCode}
            onSelectColonia={(name) => setAddressField("colonia", name)}
            fields={BUSINESS_ADDRESS_FIELDS}
            compact
          />
          <Suspense
            fallback={
              <div className="h-[220px] rounded-ate-lg bg-ate-bg-card border border-ate-border animate-pulse" />
            }
          >
            <MapSection
              values={address}
              onChange={setAddressField}
              mapCenter={mapCenter}
              onMapCenterChange={setMapCenter}
              onUseGeoLocation={useGeoLocation}
              geoLoading={geoLoading}
              onError={(message) => push(message, "error")}
              compact
            />
          </Suspense>
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div>
              <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Horario</h3>
              <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">Día sin horario = cerrado</p>
            </div>
            <Toggle
              active={Boolean(hours.enabled)}
              onToggle={(value) => setHours((current) => ({ ...current, enabled: value }))}
              label="Horario habilitado"
            />
          </div>
          {hours.enabled && (
            <HoursEditor
              hoursState={hours}
              onHoursChange={setHours}
              timezone={timezone}
              onTimezoneChange={setTimezone}
            />
          )}
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex flex-col gap-4">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Envíos</h3>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Rango de entrega (km)
            </span>
            <input
              className={inputClass}
              type="number"
              min="0"
              step="0.1"
              value={form.delivery_max_distance_km}
              onChange={(e) => setField("delivery_max_distance_km", e.target.value)}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Tiempo de entrega estimado
            </span>
            <input
              className={inputClass}
              type="text"
              maxLength={120}
              value={form.delivery_time_estimate}
              onChange={(e) => setField("delivery_time_estimate", e.target.value)}
              placeholder="Ej. 30-45 min"
            />
          </label>
        </section>

        {error && <p className="text-ate-sm text-ate-red m-0">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
        >
          {saving ? "Enviando solicitud…" : "Enviar solicitud de activación"}
        </button>
      </form>
    </main>
  );
};

export default NewBusinessPage;
