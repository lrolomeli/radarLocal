import { MessageCircle, Store } from "lucide-react";
import { businessRequestLink } from "../../config.js";

const BusinessRequestNotice = () => {
  const whatsapp = businessRequestLink();

  return (
    <section className="px-4 pb-6">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 text-center">
        <span className="grid place-items-center w-9 h-9 mx-auto rounded-full bg-ate-bg-badge">
          <Store size={18} className="text-ate-text-primary" />
        </span>
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mt-2">
          ¿No encuentras el negocio del que quieres ordenar?
        </h2>
        <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">
          Si está dentro de nuestro rango de cobertura, seguro te lo llevamos.
        </p>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-ate-pill bg-ate-ink text-white px-4 py-2.5 ue-touch-target text-ate-sm font-semibold no-underline"
          >
            <MessageCircle size={16} /> Escríbenos por WhatsApp
          </a>
        )}
      </div>
    </section>
  );
};

export default BusinessRequestNotice;
