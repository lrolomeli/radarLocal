import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, MapPin, Navigation } from "lucide-react";
import { useToast } from "../contexts/ToastContext.jsx";
import { placeService } from "../services/placeService.js";
import TextField, { getInputClasses } from "../ui/TextField.jsx";
import { BUSINESS_CATEGORIES } from "../utils/businessCategories.js";

const initialForm = {
  name: "",
  description: "",
  category: "restaurantes",
  neighborhood: "",
  street: "",
  ext_num: "",
  colonia: "",
  city: "Guadalajara",
  zip: "",
  photo_url: "",
  address_public: false,
};

const AddPlacePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [form, setForm] = useState(initialForm);
  const [coords, setCoords] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [formError, setFormError] = useState(null);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const requestLocation = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Tu navegador no permite compartir ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        setGeoError(
          "No pudimos obtener tu ubicación. Activa el GPS y vuelve a intentarlo."
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const create = useMutation({
    mutationFn: () =>
      placeService.create({
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category || null,
        neighborhood: form.neighborhood.trim() || form.colonia.trim(),
        address: {
          street: form.street.trim(),
          ext_num: form.ext_num.trim(),
          colonia: form.colonia.trim(),
          city: form.city.trim(),
          zip: form.zip.trim(),
        },
        latitude: coords.lat,
        longitude: coords.lng,
        checkin_latitude: coords.lat,
        checkin_longitude: coords.lng,
        photo_url: form.photo_url.trim() || null,
        address_public: form.address_public,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["places"] });
      queryClient.invalidateQueries({ queryKey: ["explorer"] });
      push("Lugar agregado. Espera las confirmaciones de la comunidad.", "success");
      navigate("/explorador");
    },
    onError: (error) => setFormError(error),
  });

  const submit = (event) => {
    event.preventDefault();
    setFormError(null);
    if (!coords) {
      setFormError({ message: "Activa tu ubicación para agregar el lugar." });
      return;
    }
    if (form.name.trim().length < 2) {
      setFormError({ message: "Escribe el nombre del lugar." });
      return;
    }
    if (form.description.trim().length < 20) {
      setFormError({ message: "Escribe una descripción de al menos 20 caracteres." });
      return;
    }
    if (!form.street.trim() && !form.colonia.trim()) {
      setFormError({ message: "Indica la calle o la colonia del lugar." });
      return;
    }
    create.mutate();
  };

  const candidate = formError?.details?.candidate;

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Agregar un lugar</h1>
        <p className="m-0 mt-1 text-ate-sm text-ate-text-secondary">
          ¿Conoces un lugar rico que no está en el mapa? Compártelo con la comunidad.
        </p>
        <p className="m-0 mt-2 flex items-start gap-1.5 text-ate-2xs text-ate-text-hint">
          <MapPin size={12} className="shrink-0 mt-0.5" />
          Debes estar a menos de 100 m del lugar. Otros usuarios lo confirmarán antes de que sea
          público.
        </p>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 mb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">Tu ubicación</p>
            <p className="m-0 text-ate-2xs text-ate-text-hint">
              La usamos como ubicación del lugar y como check-in.
            </p>
          </div>
          <button
            type="button"
            onClick={requestLocation}
            className="ue-touch-target shrink-0 inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary"
          >
            <Navigation size={14} /> {coords ? "Actualizar" : "Usar mi ubicación"}
          </button>
        </div>
        {coords && (
          <p className="m-0 mt-2 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-green">
            <Check size={12} /> Ubicación lista
          </p>
        )}
        {geoError && (
          <p className="m-0 mt-2 inline-flex items-start gap-1 text-ate-2xs text-ate-amber">
            <AlertTriangle size={12} className="shrink-0 mt-0.5" /> {geoError}
          </p>
        )}
      </section>

      <form onSubmit={submit} className="space-y-4">
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 space-y-3">
          <TextField
            label="Nombre del lugar"
            value={form.name}
            onChange={(event) => setField("name", event.target.value)}
            placeholder="Ej. Cocina de Doña Mary"
            maxLength={120}
          />
          <TextField
            label="Descripción"
            multiline
            rows={3}
            value={form.description}
            onChange={(event) => setField("description", event.target.value)}
            placeholder="Qué venden, por qué vale la pena, cómo llegar…"
            maxLength={1000}
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-ate-xs font-semibold text-ate-text-secondary">Categoría</span>
              <select
                value={form.category}
                onChange={(event) => setField("category", event.target.value)}
                className={getInputClasses({ variant: "sm" })}
              >
                {BUSINESS_CATEGORIES.map((category) => (
                  <option key={category.key} value={category.key}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <TextField
              label="Colonia"
              value={form.neighborhood}
              onChange={(event) => setField("neighborhood", event.target.value)}
              placeholder="Ej. Centro"
              maxLength={80}
            />
          </div>
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 space-y-3">
          <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">Dirección</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <TextField
                label="Calle"
                value={form.street}
                onChange={(event) => setField("street", event.target.value)}
                maxLength={160}
              />
            </div>
            <TextField
              label="Número"
              value={form.ext_num}
              onChange={(event) => setField("ext_num", event.target.value)}
              maxLength={20}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Colonia"
              value={form.colonia}
              onChange={(event) => setField("colonia", event.target.value)}
              maxLength={120}
            />
            <TextField
              label="Ciudad"
              value={form.city}
              onChange={(event) => setField("city", event.target.value)}
              maxLength={120}
            />
          </div>
          <TextField
            label="Código postal"
            value={form.zip}
            onChange={(event) => setField("zip", event.target.value)}
            maxLength={10}
          />
          <TextField
            label="Foto (URL opcional)"
            value={form.photo_url}
            onChange={(event) => setField("photo_url", event.target.value)}
            placeholder="https://…"
            maxLength={500}
          />

          <label className="flex items-start gap-2 text-ate-xs text-ate-text-secondary">
            <input
              type="checkbox"
              checked={form.address_public}
              onChange={(event) => setField("address_public", event.target.checked)}
              className="mt-0.5"
            />
            <span>
              Mostrar la dirección exacta en el perfil público
              <span className="block text-ate-2xs text-ate-text-hint">
                Si lo dejas desactivado, mostraremos solo la colonia y una ubicación aproximada.
              </span>
            </span>
          </label>
        </section>

        {formError?.message && (
          <div className="rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 text-ate-xs text-ate-red">
            <p className="m-0 font-semibold">{formError.message}</p>
            {candidate && (
              <p className="m-0 mt-1">
                Ya existe: <strong>{candidate.name}</strong>.{" "}
                {["community", "active"].includes(candidate.profile_status) && candidate.slug ? (
                  <Link to={`/${candidate.slug}`} className="font-bold underline">
                    Ver lugar
                  </Link>
                ) : (
                  "Búscalo en la comunidad para recomendarlo."
                )}
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <Link
            to="/explorador"
            className="flex-1 ue-touch-target inline-flex items-center justify-center rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold no-underline"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={create.isPending}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
          >
            {create.isPending ? "Agregando…" : "Agregar lugar"}
          </button>
        </div>
      </form>
    </main>
  );
};

export default AddPlacePage;
