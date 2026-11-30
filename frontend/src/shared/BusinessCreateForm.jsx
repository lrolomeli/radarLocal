import { lazy, Suspense, useState } from "react";
import { useToast } from "../contexts/ToastContext.jsx";
import { addressService } from "../services/addressService.js";
import AddressFields from "./AddressFields.jsx";
import AddressSearch from "./AddressSearch.jsx";
import { BUSINESS_ADDRESS_FIELDS } from "../utils/addressFields.js";
import { BUSINESS_CATEGORIES } from "../utils/businessCategories.js";
import businessTerms from "../content/legal/businessTerms.js";
import { slugify } from "../utils/slug.js";

const MapSection = lazy(() => import("./MapSection.jsx"));

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const initialForm = {
  name: "",
  slug: "",
  category: "",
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

const BusinessCreateForm = ({
  submitLabel = "Crear negocio",
  savingLabel = "Creando…",
  onSubmit,
  requireTerms = false,
}) => {
  const { push } = useToast();

  const [form, setForm] = useState(initialForm);
  const [address, setAddress] = useState(initialAddress);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [colonias, setColonias] = useState([]);
  const [cpLoading, setCpLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pinEditing, setPinEditing] = useState(false);

  const hasPin = Boolean(
    address.latitude !== null &&
      address.latitude !== "" &&
      address.longitude !== null &&
      address.longitude !== "" &&
      Number.isFinite(Number(address.latitude)) &&
      Number.isFinite(Number(address.longitude))
  );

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

  const validateStepOne = () => {
    if (!form.name.trim()) return "El nombre del negocio es requerido";
    if (!/^[a-z0-9][a-z0-9-]{1,49}$/.test(form.slug)) {
      return "La URL solo puede tener minúsculas, números y guiones";
    }
    if (!form.category) return "La categoría es requerida";
    return null;
  };

  const validateStepTwo = () => {
    if (!String(address.street || "").trim()) return "La calle es requerida";
    if (!String(address.ext_num || "").trim()) return "El número exterior es requerido";
    if (!String(address.colonia || "").trim()) return "La colonia es requerida";
    if (!String(address.city || "").trim()) return "La ciudad es requerida";
    if (!String(address.zip || "").trim()) return "El código postal es requerido";
    if (
      address.latitude === null ||
      address.latitude === "" ||
      address.longitude === null ||
      address.longitude === "" ||
      !Number.isFinite(Number(address.latitude)) ||
      !Number.isFinite(Number(address.longitude))
    ) {
      return "Selecciona la ubicación del negocio en el mapa";
    }
    return null;
  };

  const startPinEdit = () => {
    setError("");
    setPinEditing(true);
  };

  const finishPinEdit = () => {
    if (!hasPin) {
      setError("Selecciona la ubicación del negocio en el mapa");
      return;
    }
    setError("");
    setPinEditing(false);
  };

  const goNext = (event) => {
    event.preventDefault();
    const invalid = validateStepOne();
    if (invalid) {
      setError(invalid);
      return;
    }
    setError("");
    setPinEditing(false);
    setStep(2);
  };

  const save = async (event) => {
    event.preventDefault();
    const invalid = validateStepOne() || validateStepTwo();
    if (invalid) {
      setError(invalid);
      return;
    }
    if (requireTerms && !termsAccepted) {
      setError("Debes aceptar los Términos para Negocios");
      return;
    }

    setError("");
    setSaving(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        slug: form.slug,
        category: form.category,
        address,
        ...(requireTerms
          ? {
              terms_accepted: true,
              terms_version: businessTerms.version,
            }
          : {}),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={step === 1 ? goNext : save} noValidate className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <span className="text-ate-2xs font-semibold text-ate-text-primary">Paso {step} de 2</span>
          <span className="text-ate-2xs text-ate-text-hint">
            {step === 1 ? "Datos del negocio" : "Domicilio y ubicación"}
          </span>
        </div>
        <div
          className="flex gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={2}
          aria-valuenow={step}
          aria-label="Progreso del alta"
        >
          <span className={`h-1.5 flex-1 rounded-full ${step >= 1 ? "bg-ate-black" : "bg-ate-border"}`} />
          <span className={`h-1.5 flex-1 rounded-full ${step >= 2 ? "bg-ate-black" : "bg-ate-border"}`} />
        </div>
      </div>

      {step === 1 && (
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
              {window.location.host}/{form.slug || "slug"}
            </span>
          </label>

          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría *</span>
            <select
              className={inputClass}
              value={form.category}
              onChange={(e) => setField("category", e.target.value)}
            >
              <option value="" disabled>
                Selecciona una categoría
              </option>
              {BUSINESS_CATEGORIES.map((category) => (
                <option key={category.key} value={category.key}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {step === 2 && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex flex-col gap-3">
          <h3 className="text-ate-md font-semibold text-ate-text-primary m-0">Domicilio y ubicación</h3>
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
          <p className="text-ate-2xs text-ate-text-hint m-0">
            {pinEditing
              ? "Mueve el mapa hasta la ubicación del negocio. Luego toca “Listo”."
              : "El mapa está bloqueado para evitar moverlo sin querer. Toca “Editar pin” para ajustar la ubicación."}
          </p>
          <Suspense
            fallback={
              <div className="h-[220px] rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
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
              pinLocked={!pinEditing}
              pinEditing={pinEditing}
              onEditPin={startPinEdit}
              onDoneEditPin={finishPinEdit}
              compact
            />
          </Suspense>
        </section>
      )}

      {requireTerms && step === 2 && (
        <label className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 text-ate-xs text-ate-text-secondary">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(event) => setTermsAccepted(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span>
            Acepto los{" "}
            <a
              href="/terminos-negocio"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ate-text-link font-semibold"
            >
              Términos para Negocios
            </a>{" "}
            y el{" "}
            <a
              href="/aviso-de-privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ate-text-link font-semibold"
            >
              Aviso de Privacidad
            </a>
            . Declaro contar con facultades para autorizar la publicación del negocio.
          </span>
        </label>
      )}

      {error && <p className="text-ate-sm text-ate-red m-0">{error}</p>}

      {step === 1 ? (
        <button
          type="submit"
          className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold"
        >
          Continuar
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setError("");
              setPinEditing(false);
              setStep(1);
            }}
            className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-sm font-bold text-ate-text-secondary px-4"
          >
            Atrás
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
          >
            {saving ? savingLabel : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
};

export default BusinessCreateForm;
