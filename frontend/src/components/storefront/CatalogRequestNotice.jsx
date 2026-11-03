import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { catalogRequestLink } from "../../config.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import OrderRequestForm from "./OrderRequestForm.jsx";
import OrderRequestConfirmationModal from "./OrderRequestConfirmationModal.jsx";

const CatalogRequestNotice = ({ business }) => {
  const { isLoggedIn } = useAuth();
  const [sent, setSent] = useState(null);
  const whatsapp = catalogRequestLink(business?.name);
  const name = business?.name || "este negocio";

  return (
    <section className="mt-5 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">¿Qué vas a llevar?</h2>
      <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">
        Pide cualquier cosa, aunque no esté en el menú de {name}.{" "}
        {isLoggedIn
          ? "Escríbelo aquí y te confirmamos por WhatsApp."
          : "Escríbenos por WhatsApp y te ayudamos a pedirlo."}
      </p>

      <OrderRequestForm business={business} onSent={setSent} />

      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center justify-center gap-2 rounded-ate-pill border border-ate-border bg-ate-bg-card px-4 py-2.5 text-ate-sm font-semibold text-ate-text-primary ue-touch-target no-underline"
        >
          <MessageCircle size={16} aria-hidden="true" /> Pedir por WhatsApp
        </a>
      )}

      <p className="text-ate-2xs text-ate-text-hint mt-3 mb-0">
        El costo y la entrega se confirman por WhatsApp antes de preparar tu pedido.
      </p>

      <OrderRequestConfirmationModal request={sent} onClose={() => setSent(null)} />
    </section>
  );
};

export default CatalogRequestNotice;
