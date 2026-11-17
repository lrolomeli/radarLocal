import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Clock, MapPin, Navigation } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { businessRequestService } from "../services/businessRequestService.js";
import TextField, { getInputClasses } from "../ui/TextField.jsx";
import { BUSINESS_CATEGORIES } from "../utils/businessCategories.js";
import { relativeDate } from "../utils/market.js";

const STATUS_LABELS = {
  new: "Recibida",
  contacted: "Contactado por WhatsApp",
  scheduled: "Agendada",
  activated: "Activada",
  rejected: "Rechazada",
  cancelled: "Cancelada",
};

const initialForm = {
  business_name: "",
  category: "restaurantes",
  contact_phone: "",
  neighborhood: "",
  street: "",
  ext_num: "",
  colonia: "",
  city: "Guadalajara",
  zip: "",
  notes: "",
};

const BusinessRequestPage = () => {
  const { user } = useAuth();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const [form, setForm] = useState({
    ...initialForm,
    contact_phone: user?.phone || "",
  });
  const [coords, setCoords] = useState(null);
  const [geoError, setGeoError] = useState("");
  const [formError, setFormError] = useState(null);
  const [created, setCreated] = useState(null);

  const invite = useQuery({
    queryKey: ["invite", inviteToken],
    queryFn: () => businessRequestService.inviteStatus(inviteToken),
    enabled: Boolean(inviteToken),
    retry: false,
  });

  useEffect(() => {
    const prefill = invite.data?.prefill;
    if (!prefill) return;
    setForm((prev) => ({
      ...prev,
      business_name: prev.business_name || prefill.business_name || "",
      neighborhood: prev.neighborhood || prefill.neighborhood || "",
      category: prev.category || prefill.category || "restaurantes",
    }));
  }, [invite.data]);

  const mine = useQuery({
    queryKey: ["business-requests", "mine"],
    queryFn: () => businessRequestService.mine(),
  });

  const hasRecent = (mine.data || []).some(
    (request) => Date.now() - new Date(request.created_at).getTime() < 24 * 60 * 60 * 1000
  );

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
      () => setGeoError("No pudimos obtener tu ubicación. Puedes enviar la solicitud sin ella."),
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const create = useMutation({
    mutationFn: () =>
      businessRequestService.create({
        business_name: form.business_name.trim(),
        category: form.category || null,
        contact_phone: form.contact_phone.replace(/\D/g, ""),
        neighborhood: form.neighborhood.trim() || form.colonia.trim(),
        address: {
          street: form.street.trim(),
          ext_num: form.ext_num.trim(),
          colonia: form.colonia.trim(),
          city: form.city.trim(),
          zip: form.zip.trim(),
        },
        notes: form.notes.trim(),
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        ...(inviteToken && invite.data?.valid ? { invite_token: inviteToken } : {}),
      }),
    onSuccess: (request) => {
      setCreated(request);
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ["business-requests", "mine"] });
      push("Solicitud enviada. El equipo te contactará por WhatsApp.", "success");
    },
    onError: (error) => setFormError(error),
  });

  const submit = (event) => {
    event.preventDefault();
    setFormError(null);
    if (form.business_name.trim().length < 2) {
      setFormError({ message: "Escribe el nombre de tu negocio." });
      return;
    }
    if (form.contact_phone.replace(/\D/g, "").length !== 10) {
      setFormError({ message: "Escribe un teléfono de contacto de 10 dígitos." });
      return;
    }
    create.mutate();
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">
          Registra tu negocio
        </h1>
        <p className="m-0 mt-1 text-ate-sm text-ate-text-secondary">
          Envíanos tus datos y el equipo de Aytencargo te contactará por WhatsApp para verificarlo
          y publicarlo.
        </p>
        <p className="m-0 mt-2 flex items-start gap-1.5 text-ate-2xs text-ate-text-hint">
          <Check size={12} className="shrink-0 mt-0.5" />
          Todo se gestiona aquí. La verificación se hace por WhatsApp; no necesitas subir
          documentos.
        </p>
      </section>

      {inviteToken && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 mb-4">
          {invite.isLoading ? (
            <p className="m-0 text-ate-xs text-ate-text-hint">Validando invitación…</p>
          ) : invite.data?.valid ? (
            <p className="m-0 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-green">
              <Check size={13} /> Invitación válida
              {invite.data.prefill?.business_name
                ? ` para ${invite.data.prefill.business_name}`
                : ""}
            </p>
          ) : (
            <p className="m-0 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-amber">
              <AlertTriangle size={13} /> La invitación no es válida o expiró. Puedes enviar tu
              solicitud de todos modos.
            </p>
          )}
        </section>
      )}

      {created && (
        <section className="rounded-ate-lg bg-ate-green/10 border border-ate-green/30 p-4 mb-4">
          <p className="m-0 text-ate-sm font-bold text-ate-green">¡Solicitud enviada!</p>
          <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
            Recibimos los datos de <strong>{created.business_name}</strong>. El equipo te
            contactará por WhatsApp al {created.contact_phone}.
          </p>
        </section>
      )}

      {(mine.data || []).length > 0 && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
          <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Mis solicitudes</h2>
          <ul className="list-none p-0 m-0 mt-2 space-y-2">
            {mine.data.map((request) => (
              <li
                key={request.id}
                className="rounded-ate-md border border-ate-border bg-ate-bg-page p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {request.business_name}
                    </span>
                    <span className="block text-ate-3xs text-ate-text-hint">
                      {relativeDate(request.created_at)}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-ate-pill bg-ate-bg-badge px-2 py-0.5 text-ate-3xs font-semibold text-ate-text-secondary">
                    {STATUS_LABELS[request.status] || request.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasRecent ? (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <p className="m-0 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-primary">
            <Clock size={13} /> Ya tienes una solicitud reciente
          </p>
          <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
            Para evitar duplicados, puedes enviar otra después de 24 horas. Si necesitas
            corregir algo, responde por WhatsApp cuando el equipo te contacte.
          </p>
        </section>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 space-y-3">
            <TextField
              label="Nombre del negocio"
              value={form.business_name}
              onChange={(event) => setField("business_name", event.target.value)}
              maxLength={160}
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-ate-xs font-semibold text-ate-text-secondary">
                  Categoría
                </span>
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
                label="Teléfono de contacto"
                value={form.contact_phone}
                onChange={(event) => setField("contact_phone", event.target.value)}
                inputMode="tel"
                maxLength={10}
              />
            </div>
            <TextField
              label="Colonia"
              value={form.neighborhood}
              onChange={(event) => setField("neighborhood", event.target.value)}
              maxLength={80}
            />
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
          </section>

          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">
                  Ubicación (opcional)
                </p>
                <p className="m-0 text-ate-2xs text-ate-text-hint">
                  Ayuda a encontrar un perfil de comunidad existente.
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
                <MapPin size={12} /> Ubicación lista
              </p>
            )}
            {geoError && (
              <p className="m-0 mt-2 inline-flex items-start gap-1 text-ate-2xs text-ate-amber">
                <AlertTriangle size={12} className="shrink-0 mt-0.5" /> {geoError}
              </p>
            )}
          </section>

          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
            <TextField
              label="Notas (opcional)"
              multiline
              rows={3}
              value={form.notes}
              onChange={(event) => setField("notes", event.target.value)}
              placeholder="Cuéntanos qué vendes, tus horarios o cómo prefieres que te contactemos."
              maxLength={1000}
            />
          </section>

          {formError?.message && (
            <div className="rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 text-ate-xs text-ate-red">
              <p className="m-0 font-semibold">{formError.message}</p>
              {formError.code === "phone_not_verified" && (
                <p className="m-0 mt-1">
                  Verifica tu teléfono desde{" "}
                  <Link to="/cuenta" className="font-bold underline">
                    Mi cuenta
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <Link
              to="/cuenta/negocios"
              className="flex-1 ue-touch-target inline-flex items-center justify-center rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold no-underline"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={create.isPending}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
            >
              {create.isPending ? "Enviando…" : "Enviar solicitud"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
};

export default BusinessRequestPage;
