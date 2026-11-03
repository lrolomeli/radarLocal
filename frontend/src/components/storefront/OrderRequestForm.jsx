import { useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { orderRequestService } from "../../services/orderRequestService.js";

const MAX_MESSAGE = 1000;
const MIN_MESSAGE = 5;

const OrderRequestForm = ({ business, onSent }) => {
  const { isLoggedIn } = useAuth();
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isLoggedIn) {
    return (
      <div className="mt-3 rounded-ate-lg border border-ate-border bg-ate-bg-badge p-3">
        <p className="text-ate-xs text-ate-text-secondary m-0">
          Inicia sesión para enviar tu pedido desde la app. También puedes pedirlo por WhatsApp.
        </p>
        <Link
          to="/auth/login"
          state={{ from: business?.slug ? `/${business.slug}` : "/" }}
          className="mt-2 inline-flex items-center justify-center rounded-ate-pill bg-ate-ink px-3 py-2 text-ate-2xs font-semibold text-white ue-touch-target no-underline"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (text.length < MIN_MESSAGE) {
      setError("Escribe un poco más de detalle para que el negocio pueda ayudarte.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const request = await orderRequestService.create({
        business_id: business.id,
        message: text,
      });
      setMessage("");
      onSent?.(request);
    } catch (err) {
      setError(err.message || "No pudimos enviar tu solicitud. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3">
      <label
        htmlFor={`order-request-${business.id}`}
        className="block text-ate-2xs font-semibold text-ate-text-secondary mb-1"
      >
        Tu pedido
      </label>
      <textarea
        id={`order-request-${business.id}`}
        value={message}
        onChange={(event) => setMessage(event.target.value.slice(0, MAX_MESSAGE))}
        rows={4}
        maxLength={MAX_MESSAGE}
        placeholder="Ej. 2 kg de tortillas, 1 refresco y medio kilo de queso"
        className="w-full rounded-ate-md bg-ate-bg-input border border-ate-border p-3 text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint outline-none focus:border-ate-border-strong resize-y"
      />
      <div className="flex items-center justify-between gap-3 mt-2">
        <span className="text-ate-2xs text-ate-text-hint">
          {message.length}/{MAX_MESSAGE}
        </span>
        <button
          type="submit"
          disabled={submitting || message.trim().length < MIN_MESSAGE}
          className="inline-flex items-center justify-center gap-2 rounded-ate-pill bg-ate-ink px-4 py-2.5 text-ate-sm font-semibold text-white ue-touch-target disabled:opacity-50"
        >
          <Send size={16} aria-hidden="true" />
          {submitting ? "Enviando…" : "Enviar solicitud"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-ate-xs text-ate-red mt-2 mb-0">
          {error}
        </p>
      )}
    </form>
  );
};

export default OrderRequestForm;
