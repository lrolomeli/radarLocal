import { Store, MapPin, ArrowRight } from "lucide-react";
import { deliveryLink } from "../../config.js";

const BrandDirectory = ({ businesses = [], isLoading, search, onSearchChange }) => (
  <section id="directorio" className="px-5 pb-10 scroll-mt-20">
    <div className="flex items-end justify-between gap-3 mb-3">
      <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">Negocios disponibles</h2>
      <span className="text-ate-2xs text-ate-text-hint">{businesses.length} comercios</span>
    </div>

    <input
      className="w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong mb-4"
      placeholder="Buscar negocio…"
      value={search}
      onChange={(event) => onSearchChange(event.target.value)}
    />

    {isLoading ? (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
          />
        ))}
      </div>
    ) : businesses.length ? (
      <ul className="list-none p-0 m-0 space-y-3">
        {businesses.map((business) => (
          <li key={business.id}>
            <a
              href={deliveryLink(`/${business.slug}`)}
              className="flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 no-underline"
            >
              <span className="grid place-items-center w-12 h-12 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                {business.logo ? (
                  <img src={business.logo} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Store size={18} className="text-ate-text-hint" />
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2">
                  <span className="text-ate-sm font-semibold text-ate-text-primary truncate">
                    {business.name}
                  </span>
                  <span
                    className={`rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${
                      business.is_open
                        ? "bg-ate-green/10 text-ate-green"
                        : "bg-ate-bg-badge text-ate-text-hint"
                    }`}
                  >
                    {business.is_open ? "Abierto" : "Cerrado"}
                  </span>
                </span>
                <span className="block text-ate-2xs text-ate-text-hint truncate">
                  {[business.address?.colonia, business.address?.city]
                    .filter(Boolean)
                    .join(", ") || "Jalisco, México"}
                </span>
              </span>
              <ArrowRight size={17} className="text-ate-text-hint shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    ) : (
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
        <MapPin size={24} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">
          {search ? "Sin resultados." : "Pronto tendremos comercios cerca de ti."}
        </p>
      </div>
    )}

    <a
      href={deliveryLink("/negocios")}
      className="mt-4 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold grid place-items-center no-underline"
    >
      Ver todos los negocios
    </a>
  </section>
);

export default BrandDirectory;
