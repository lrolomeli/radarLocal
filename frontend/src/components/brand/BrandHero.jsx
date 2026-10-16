import { Store, Package, Bike, House, ArrowRight } from "lucide-react";
import { BRAND_NAME, deliveryLink } from "../../config.js";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

const CHIPS = ["Sin cuenta para explorar", "Precio justo", "Reparto digno"];

const PROCESS = [
  { key: "store", Icon: Store },
  { key: "package", Icon: Package },
  { key: "bike", Icon: Bike },
  { key: "house", Icon: House },
];

const BrandHero = ({ businesses = [] }) => {
  const logos = businesses.filter((business) => business.logo).slice(0, 8);

  return (
    <section className="bg-ate-bg-page">
      <div className="px-5 pt-10 pb-12 text-center">
        <span className="inline-flex items-center rounded-ate-pill bg-ate-ink px-3 py-1 text-ate-2xs font-semibold uppercase tracking-wide text-white">
          El delivery tapatío
        </span>

        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-2 mt-4 text-ate-amber"
        >
          {PROCESS.map(({ key, Icon }, index) => (
            <span key={key} className="flex items-center gap-2">
              {index > 0 && <ArrowRight size={18} className="text-ate-ink" />}
              <Icon size={34} />
            </span>
          ))}
        </div>

        <h1 className="font-ate-display text-ate-3xl leading-tight text-ate-text-primary mt-4 mb-3">
          Pide a domicilio en los negocios locales de tu vecindario
        </h1>

        <p className="text-ate-sm text-ate-text-secondary max-w-md mx-auto m-0">
          {BRAND_NAME} te lleva hasta tu casa lo que ocupes de la tiendita de la esquina, la
          panadería, los elotes y lo que se encuentre de paso.
        </p>

        <div className="flex flex-col gap-2 mt-6">
          <a
            href={deliveryLink()}
            className="ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold px-6 grid place-items-center no-underline"
          >
            Ay! Te Encargo
          </a>
          <a
            href="#directorio"
            className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-ink text-ate-sm font-semibold px-6 grid place-items-center no-underline"
          >
            Negocios operando
          </a>
        </div>

        <ul className="list-none p-0 m-0 mt-5 flex flex-wrap justify-center gap-x-3 gap-y-1.5">
          {CHIPS.map((chip) => (
            <li key={chip} className="text-ate-2xs text-ate-text-secondary">
              · {chip}
            </li>
          ))}
        </ul>

        <p className="text-ate-3xs text-ate-text-secondary max-w-sm mx-auto mt-4 mb-0">
          Aytencargo no opera los negocios: somos la plataforma de entrega. Cada comercio administra
          su catálogo y los productos pueden agotarse.
        </p>

        {logos.length >= 3 && (
          <div className="mt-7">
            <p className="text-ate-2xs font-semibold uppercase tracking-wide text-ate-text-secondary m-0 mb-3">
              Ya venden con nosotros
            </p>
            <ul className="list-none p-0 m-0 grid grid-cols-4 gap-2">
              {logos.map((business) => (
                <li key={business.id} className="aspect-square">
                  <a
                    href={deliveryLink(`/${business.slug}`)}
                    aria-label={business.name}
                    className="block w-full h-full"
                  >
                    <BusinessLogo
                      logo={business.logo}
                      className="w-full h-full rounded-ate-full bg-ate-bg-card border border-ate-border p-2"
                      fallbackBg={false}
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

export default BrandHero;
