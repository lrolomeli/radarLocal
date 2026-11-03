import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { catalogRequestLink } from "../../config.js";
import { storefrontService } from "../../services/storefrontService.js";

const CatalogRequestNotice = ({ businessName }) => {
  const whatsapp = catalogRequestLink(businessName);
  const { data: config } = useQuery({
    queryKey: ["config"],
    queryFn: () => storefrontService.config(),
  });
  const commissionRate = Number(config?.platform_fee_rate ?? config?.commission_rate);
  const hasCommissionRate = Number.isFinite(commissionRate) && commissionRate > 0;

  return (
    <section className="mt-5 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 text-center">
      <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
        ¿Qué vas a llevar?
      </h2>
      <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">
        Ya sabes qué ordenar y no lo ves en el menú, pídelo{" "}
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ate-text-primary font-semibold underline"
          >
            enviando un WhatsApp
          </a>
        ) : (
          "enviando un WhatsApp"
        )}
        . Estamos trabajando para incluir todos los productos de esta tienda.
      </p>
      {hasCommissionRate && (
        <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
          El costo del servicio se calcula en base al {commissionRate}% del total de la orden.
        </p>
      )}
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
