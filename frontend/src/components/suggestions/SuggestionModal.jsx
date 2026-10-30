import { useEffect, useState } from "react";
import { CheckCircle2, MessageCircle, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { Field, secondaryBtn, inputClass } from "../../components/ui.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { suggestionService } from "../../services/suggestionService.js";

const MAX_MESSAGE = 2000;

const textareaClass =
  "w-full min-h-32 px-4 py-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-base text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong focus:ring-2 focus:ring-ate-border-strong/20 resize-y";

const SuggestionModal = ({ open, onClose }) => {
  const { user } = useAuth();
  const { push } = useToast();
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const fullName = `${user?.first_name || ""} ${user?.last_name || ""}`.trim();
    setName(fullName);
    setContact(user?.email || user?.phone || "");
    setMessage("");
    setSent(false);
  }, [open, user]);

  const close = () => {
    setSent(false);
    setMessage("");
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!message.trim() || saving) return;
    setSaving(true);
    try {
      await suggestionService.create({
        message: message.trim(),
        name: name.trim(),
        contact: contact.trim(),
      });
      setSent(true);
    } catch (error) {
      push(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} label="Enviar sugerencia" variant="sheet">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">
              Buzón de sugerencias
            </h2>
            <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">
              ¿Qué te gustaría incluir o qué podríamos mejorar? Déjanos cualquier comentario
              para ayudarnos a dar un mejor servicio.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="ue-touch-target shrink-0 grid place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        {sent ? (
          <div className="py-6 text-center">
            <span className="grid place-items-center w-12 h-12 mx-auto rounded-full bg-ate-bg-badge">
              <CheckCircle2 size={24} className="text-ate-green" />
            </span>
            <p className="text-ate-base font-bold text-ate-text-primary mt-3 mb-0">
              ¡Gracias por tu sugerencia!
            </p>
            <p className="text-ate-sm text-ate-text-secondary mt-1 mb-0">
              Tu comentario nos ayuda a dar un mejor servicio.
            </p>
            <button type="button" onClick={close} className={`${secondaryBtn} py-3 mt-4`}>
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4">
            <Field label="Tu sugerencia">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value.slice(0, MAX_MESSAGE))}
                rows={5}
                required
                placeholder="Cuéntanos qué te gustaría incluir o qué podríamos mejorar…"
                className={textareaClass}
              />
              <span className="block text-right text-ate-2xs text-ate-text-hint mt-1">
                {message.length}/{MAX_MESSAGE}
              </span>
            </Field>

            <Field label="Tu nombre (opcional)">
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 120))}
                placeholder="¿Cómo te llamas?"
                className={inputClass}
              />
            </Field>

            <Field label="Contacto (opcional)">
              <input
                type="text"
                value={contact}
                onChange={(event) => setContact(event.target.value.slice(0, 200))}
                placeholder="Correo o teléfono para responderte"
                className={inputClass}
              />
            </Field>

            <p className="text-ate-2xs text-ate-text-hint m-0 mb-4">
              Si nos dejas un contacto, podemos escribirte para entender mejor tu idea.
            </p>

            <button
              type="submit"
              disabled={saving || !message.trim()}
              className="ue-touch-target w-full inline-flex items-center justify-center gap-2 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold py-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <MessageCircle size={16} />
              {saving ? "Enviando…" : "Enviar sugerencia"}
            </button>
          </form>
        )}
      </div>
    </Dialog>
  );
};

export default SuggestionModal;
