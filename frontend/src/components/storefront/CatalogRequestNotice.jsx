import { MessageCircle } from "lucide-react";
import { catalogRequestLink } from "../../config.js";

const CatalogRequestNotice = ({ businessName }) => {
  const whatsapp = catalogRequestLink(businessName);

  return (
    <section className="mt-5 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 text-center">
      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
        ¿Qué vas a llevar?
      </h2>
      <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">
        Puedes solicitar cualquier producto del negocio. Pronto agregaremos más productos al
        catálogo. Si ya sabes qué pedir,{" "}
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ate-text-primary font-semibold underline"
          >
            envíanos un WhatsApp
          </a>
        ) : (
          "envíanos un WhatsApp"
        )}{" "}
        y te atendemos.
      </p>
      <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
        Al confirmar tu pedido se agrega el costo del servicio al total.
      </p>
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center justify-center gap-2 rounded-ate-pill bg-ate-ink text-white px-4 py-2.5 ue-touch-target text-ate-sm font-semibold no-underline"
        >
          <MessageCircle size={16} /> Pedir por WhatsApp
        </a>
      )}
    </section>
  );
};

export default CatalogRequestNotice;
