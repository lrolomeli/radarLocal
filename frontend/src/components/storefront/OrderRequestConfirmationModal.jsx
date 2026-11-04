import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { officialWhatsAppDisplay, officialWhatsAppLink } from "../../config.js";

const OrderRequestConfirmationModal = ({ request, onClose }) => (
  <Dialog open={Boolean(request)} onClose={onClose} label="Solicitud enviada">
    <div className="p-5">
      <span className="mx-auto grid place-items-center w-12 h-12 rounded-ate-full bg-ate-green/10 text-ate-green">
        <CheckCircle2 size={24} aria-hidden="true" />
      </span>
      <h2 className="text-ate-lg font-bold text-ate-text-primary text-center mt-3 mb-0">
        Solicitud enviada
      </h2>
      {request?.request_number && (
        <p className="text-ate-2xs text-ate-text-hint text-center mt-1 mb-0">
          {request.request_number}
        </p>
      )}
      <p className="text-ate-sm text-ate-text-secondary text-center mt-3 mb-0">
        Recibimos tu solicitud. Te responderemos por el chat de la app o por WhatsApp desde
        nuestro número oficial{" "}
        <a
          href={officialWhatsAppLink(
            `Hola, envié la solicitud ${
              request?.request_number || ""
            } y quiero confirmar mi pedido.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-ate-text-primary underline"
        >
          {officialWhatsAppDisplay()}
        </a>{" "}
        para confirmar tu pedido.
      </p>
      <div className="mt-4 space-y-2">
        <Link
          to="/mis-ordenes?tab=requests"
          onClick={onClose}
          className="block w-full text-center rounded-ate-pill bg-ate-ink px-4 py-3 text-ate-sm font-semibold text-white ue-touch-target no-underline"
        >
          Ver mis solicitudes
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-ate-pill border border-ate-border bg-ate-bg-card px-4 py-3 text-ate-sm font-semibold text-ate-text-primary ue-touch-target"
        >
          Seguir explorando
        </button>
      </div>
    </div>
  </Dialog>
);

export default OrderRequestConfirmationModal;
