import { useEffect, useState } from "react";
import { Store } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { businessService } from "../../services/businessService.js";
import businessTerms from "../../content/legal/businessTerms.js";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const RELATIONSHIPS = [
  { value: "owner", label: "Soy el dueño" },
  { value: "manager", label: "Soy encargado" },
  { value: "representative", label: "Soy representante legal" },
  { value: "other", label: "Otro" },
];

const ClaimBusinessModal = ({ open, business, onClose, onSubmitted }) => {
  const { user } = useAuth();
  const [form, setForm] = useState({
    claimant_name: "",
    phone: "",
    email: "",
    relationship: "owner",
    message: "",
  });
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
    setForm({
      claimant_name: fullName || "",
      phone: user?.phone || "",
      email: user?.email || "",
      relationship: "owner",
      message: "",
    });
    setAccepted(false);
    setError("");
    setDone(false);
  }, [open, user]);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.claimant_name.trim()) return setError("Escribe tu nombre");
    const phone = form.phone.replace(/\D/g, "").slice(0, 10);
    if (phone.length !== 10) return setError("El teléfono debe tener 10 dígitos");
    if (!accepted) return setError("Debes aceptar los Términos para Negocios");

    setLoading(true);
    try {
      await businessService.claim(business.slug, {
        claimant_name: form.claimant_name.trim(),
        phone,
        email: form.email.trim() || undefined,
        relationship: form.relationship,
        message: form.message.trim() || undefined,
        terms_accepted: true,
        terms_version: businessTerms.version,
      });
      setDone(true);
      onSubmitted?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={`Reclamar perfil de ${business?.name || "negocio"}`}
      zIndex={720}
      panelClassName="p-5 max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary">
          <Store size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-ate-md font-bold text-ate-text-primary">
            Reclamar perfil
          </h2>
          <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
            {business?.name}. Tu solicitud será revisada por el equipo de Aytencargo antes de
            autorizar el perfil.
          </p>
        </div>
      </div>

      {done ? (
        <div className="mt-5">
          <p className="m-0 rounded-ate-lg bg-ate-bg-card p-3 text-ate-sm text-ate-text-secondary">
            Recibimos tu solicitud. Te contactaremos para verificar la información antes de
            autorizar el perfil.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full ue-touch-target rounded-ate-lg bg-ate-ink px-4 py-3 text-ate-sm font-bold text-white"
          >
            Entendido
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <label className="block">
            <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
              Tu nombre *
            </span>
            <input
              className={inputClass}
              value={form.claimant_name}
              onChange={(event) => setField("claimant_name", event.target.value)}
              autoComplete="name"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
              WhatsApp *
            </span>
            <input
              className={inputClass}
              value={form.phone}
              onChange={(event) =>
                setField("phone", event.target.value.replace(/\D/g, "").slice(0, 10))
              }
              inputMode="numeric"
              autoComplete="tel"
              placeholder="10 dígitos"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
              Correo (opcional)
            </span>
            <input
              className={inputClass}
              value={form.email}
              onChange={(event) => setField("email", event.target.value)}
              type="email"
              autoComplete="email"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
              Relación con el negocio
            </span>
            <select
              className={inputClass}
              value={form.relationship}
              onChange={(event) => setField("relationship", event.target.value)}
            >
              {RELATIONSHIPS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
              Mensaje o prueba (opcional)
            </span>
            <textarea
              className={`${inputClass} min-h-20 py-2`}
              value={form.message}
              onChange={(event) => setField("message", event.target.value)}
              maxLength={1000}
              placeholder="Por ejemplo: mi número aparece en el perfil de Google del negocio."
            />
          </label>

          <label className="flex items-start gap-2 text-ate-xs text-ate-text-secondary">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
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
              . Declaro contar con facultades para autorizar el uso de los datos del negocio.
            </span>
          </label>

          {error && <p className="m-0 text-ate-sm text-ate-red">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full ue-touch-target rounded-ate-lg bg-ate-ink px-4 py-3 text-ate-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? "Enviando…" : "Enviar solicitud"}
          </button>
          <p className="m-0 text-center text-ate-3xs text-ate-text-hint">
            Versión {businessTerms.version}
          </p>
        </form>
      )}
    </Dialog>
  );
};

export default ClaimBusinessModal;
