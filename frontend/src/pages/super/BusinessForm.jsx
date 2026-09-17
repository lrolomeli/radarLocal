import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Upload } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { addressService } from "../../services/addressService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import AddressFields from "../../shared/AddressFields.jsx";
import AddressSearch from "../../shared/AddressSearch.jsx";
import HoursEditor from "../../components/hours/HoursEditor.jsx";
import Toggle from "../../ui/Toggle.jsx";
import { BUSINESS_ADDRESS_FIELDS } from "../../utils/addressFields.js";
import { BUSINESS_CATEGORIES } from "../../utils/businessCategories.js";
import { EMPTY_HOURS } from "../../utils/days.js";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const EMPTY = {
  name: "",
  slug: "",
  description: "",
  category: "",
  active: true,
  delivery_max_distance_km: 0.5,
  timezone: "America/Mexico_City",
  hours: { ...EMPTY_HOURS },
  address: { street: "", ext_num: "", colonia: "", city: "", zip: "" },
};

const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);

const BusinessForm = () => {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { push } = useToast();

  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [uploading, setUploading] = useState("");
  const logoRef = useRef(null);
  const bannerRef = useRef(null);

  useEffect(() => {
    if (isNew) return;
    let active = true;
    businessService
      .get(id)
      .then((b) => {
        if (!active) return;
        setForm({
          name: b.name || "",
          slug: b.slug || "",
          description: b.description || "",
          category: b.category || "",
          active: b.active !== false,
          delivery_max_distance_km: b.delivery_max_distance_km ?? 0.5,
          timezone: b.timezone || "America/Mexico_City",
          hours: { ...EMPTY_HOURS, ...(b.hours || {}) },
          address: { ...EMPTY.address, ...(b.address || {}) },
          logo: b.logo,
          banner: b.banner,
        });
        if (b.address?.latitude && b.address?.longitude) {
          setMapCenter([Number(b.address.latitude), Number(b.address.longitude)]);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, isNew]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setAddressField = (key, value) =>
    setForm((f) => ({ ...f, address: { ...f.address, [key]: value } }));

  const handleSearchSelect = (fields) => {
    setForm((f) => ({ ...f, address: { ...f.address, ...fields } }));
    if (fields.latitude && fields.longitude) setMapCenter([fields.latitude, fields.longitude]);
  };

  const lookupZipCode = async (cp) => {
    if (!/^\d{5}$/.test(cp || "")) return;
    setCpLoading(true);
    try {
      const res = await addressService.lookupCp(cp);
      const postcodes = res?.data?.postcodes || [];
      if (!postcodes.length) throw new Error("no postcodes");
      const first = postcodes[0];
      setForm((f) => ({
        ...f,
        address: { ...f.address, city: first.d_ciudad || first.d_mnpio || f.address.city, colonia: "" },
      }));
      const names = [...new Set(postcodes.map((p) => p.d_asenta).filter(Boolean))];
      setColonias(names);
      if (names.length === 1) setAddressField("colonia", names[0]);
    } catch {
      setColonias([]);
      setError("Código postal no encontrado");
    } finally {
      setCpLoading(false);
    }
  };

  const useGeoLocation = () => {
    if (!navigator.geolocation) return setError("Tu navegador no soporta geolocalización");
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((f) => ({ ...f, address: { ...f.address, latitude, longitude } }));
        setMapCenter([latitude, longitude]);
        setGeoLoading(false);
      },
      () => {
        setError("No se pudo obtener tu ubicación");
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const upload = async (file, kind) => {
    if (!file || isNew) return;
    setUploading(kind);
    try {
      const result =
        kind === "logo"
          ? await businessService.uploadLogo(id, file)
          : await businessService.uploadBanner(id, file);
      setField(kind, result.url);
      push("Imagen actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setUploading("");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("El nombre es requerido");
    if (!/^[a-z0-9][a-z0-9-]{1,49}$/.test(form.slug)) {
      return setError("El slug solo puede tener minúsculas, números y guiones");
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug,
        description: form.description,
        category: form.category || null,
        active: form.active,
        delivery_max_distance_km: parseFloat(form.delivery_max_distance_km) || 0,
        timezone: form.timezone,
        hours: form.hours,
        address: form.address,
      };
      if (isNew) {
        const created = await businessService.create(payload);
        push("Negocio creado", "success");
        navigate(`/super/negocios/${created.id}`, { replace: true });
      } else {
        await businessService.update(id, payload);
        push("Negocio actualizado", "success");
        navigate("/super/negocios");
      }
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-ate-text-hint animate-skeleton-pulse">Cargando negocio…</div>;
  }

  return (
    <form onSubmit={save} className="pb-24">
      <button
        type="button"
        onClick={() => navigate("/super/negocios")}
        className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0 mb-4"
      >
        <ChevronLeft size={16} /> Negocios
      </button>

      <h2 className="text-ate-lg font-bold text-ate-text-primary mb-4">
        {isNew ? "Nuevo negocio" : "Editar negocio"}
      </h2>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4 flex flex-col gap-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre *</span>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => {
              const value = e.target.value;
              setForm((f) => ({
                ...f,
                name: value,
                slug: isNew && (f.slug === "" || f.slug === slugify(f.name)) ? slugify(value) : f.slug,
              }));
            }}
            placeholder="Ej. Frutería Don Pedro"
          />
        </label>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Slug (URL) *</span>
          <input
            className={inputClass}
            value={form.slug}
            onChange={(e) => setField("slug", slugify(e.target.value))}
            placeholder="fruteria-don-pedro"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">delivery.aytencargo.com/{form.slug || "slug"}</span>
        </label>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
          <textarea
            className="w-full px-4 py-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong resize-y"
            rows={2}
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="Frutas y verduras frescas"
          />
        </label>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría</span>
          <select
            className={inputClass}
            value={form.category}
            onChange={(e) => setField("category", e.target.value)}
          >
            <option value="">Sin categoría</option>
            {BUSINESS_CATEGORIES.map((category) => (
              <option key={category.key} value={category.key}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center justify-between">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Negocio activo</span>
          <Toggle active={form.active} onToggle={(v) => setField("active", v)} label="Negocio activo" />
        </div>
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
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4 flex flex-col gap-3">
        <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Ubicación</h3>
        <AddressSearch onSelect={handleSearchSelect} />
        <AddressFields
          values={form.address}
          onChange={setAddressField}
          colonias={colonias}
          cpLoading={cpLoading}
          onLookupZip={lookupZipCode}
          onSelectColonia={(name) => setAddressField("colonia", name)}
          fields={BUSINESS_ADDRESS_FIELDS}
          compact
        />
        <Suspense fallback={<div className="h-[220px] rounded-ate-lg bg-ate-bg-card border border-ate-border animate-pulse" />}>
          <MapSection
            values={form.address}
            onChange={setAddressField}
            mapCenter={mapCenter}
            onMapCenterChange={setMapCenter}
            onUseGeoLocation={useGeoLocation}
            geoLoading={geoLoading}
            onError={setError}
            compact
          />
        </Suspense>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Horario</h3>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">Día sin horario = cerrado</p>
          </div>
          <Toggle
            active={form.hours.enabled}
            onToggle={(v) => setField("hours", { ...form.hours, enabled: v })}
            label="Horario habilitado"
          />
        </div>
        {form.hours.enabled && (
          <HoursEditor
            hoursState={form.hours}
            onHoursChange={(h) => setField("hours", h)}
            timezone={form.timezone}
            onTimezoneChange={(tz) => setField("timezone", tz)}
          />
        )}
      </section>

      {!isNew && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0 mb-3">Imágenes</h3>
          <div className="grid grid-cols-2 gap-3">
            {["logo", "banner"].map((kind) => (
              <div key={kind}>
                <div className="h-24 rounded-ate-lg bg-ate-bg-badge border border-ate-border overflow-hidden grid place-items-center mb-2">
                  {form[kind] ? (
                    <img src={form[kind]} alt={kind} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-ate-2xs text-ate-text-hint">{kind === "logo" ? "Logo" : "Banner"}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => (kind === "logo" ? logoRef : bannerRef).current?.click()}
                  disabled={uploading === kind}
                  className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Upload size={14} /> {uploading === kind ? "Subiendo…" : "Cambiar"}
                </button>
                <input
                  ref={kind === "logo" ? logoRef : bannerRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => upload(e.target.files?.[0], kind)}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Guardando…" : isNew ? "Crear negocio" : "Guardar cambios"}
      </button>
    </form>
  );
};

export default BusinessForm;