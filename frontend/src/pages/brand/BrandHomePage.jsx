import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Truck, Store, MapPin, ArrowRight, Heart } from "lucide-react";
import { BRAND_NAME, deliveryLink } from "../../config.js";
import { storefrontService } from "../../services/storefrontService.js";
import LocalCommerceModal from "../../components/brand/LocalCommerceModal.jsx";

const BrandHomePage = () => {
  // El modal aparece en cada visita/recarga: sin persistencia.
  const [modalOpen, setModalOpen] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setModalOpen(true);
  }, []);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["brand", "directory"],
    queryFn: () => storefrontService.directory(),
  });

  const filtered = (businesses || []).filter((business) =>
    business.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const goToDelivery = (path = "") => {
    window.location.href = deliveryLink(path);
  };

  return (
    <div className="min-h-screen bg-ate-bg-page">
      <header className="sticky top-0 z-30 bg-ate-bg-page/90 backdrop-blur border-b border-ate-border">
        <div className="max-w-3xl mx-auto px-5 h-16 flex items-center gap-3">
          <span className="grid place-items-center w-9 h-9 rounded-ate-md bg-ate-black text-white">
            <Truck size={19} />
          </span>
          <span className="font-bold tracking-tight text-ate-base text-ate-text-primary">
            {BRAND_NAME}
          </span>
          <div className="flex-1" />
          <a
            href={deliveryLink()}
            className="ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 grid place-items-center no-underline"
          >
            Pedir ahora
          </a>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pb-16 animate-fade-slide-up">
        <section className="pt-10 pb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-ate-pill bg-ate-amber-bg px-3 py-1 text-ate-2xs font-semibold uppercase tracking-wide text-ate-amber">
            <Heart size={12} /> Jalisco, México
          </span>
          <h1 className="text-ate-3xl font-bold text-ate-text-primary leading-tight mt-4 mb-3">
            Compra en tu colonia,
            <br />
            nosotros lo llevamos.
          </h1>
          <p className="text-ate-sm text-ate-text-secondary max-w-md mx-auto m-0">
            Somos la entrega a domicilio de los negocios locales. Fruterías, abarrotes, tiendas de
            barrio: pide y apoya a quien te atiende todos los días.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center mt-6">
            <a
              href={deliveryLink()}
              className="ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold px-6 grid place-items-center no-underline"
            >
              Explorar negocios
            </a>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold px-6"
            >
              ¿Por qué local?
            </button>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-3 mb-10">
          {[
            { icon: Store, title: "Negocios de barrio", text: "Tiendas y fruterías reales, con dueño con nombre." },
            { icon: Truck, title: "Entrega local", text: "Repartidores de tu zona, en minutos." },
            { icon: Heart, title: "Dinero que se queda", text: "El 100% de tu compra apoya al comercio local." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
              <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge mb-2">
                <Icon size={17} className="text-ate-text-primary" />
              </span>
              <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">{title}</h2>
              <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1">{text}</p>
            </div>
          ))}
        </section>

        <section>
          <div className="flex items-end justify-between gap-3 mb-3">
            <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">Directorio de negocios</h2>
            <span className="text-ate-2xs text-ate-text-hint">{filtered.length} comercios</span>
          </div>

          <input
            className="w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong mb-4"
            placeholder="Buscar negocio…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
          ) : filtered.length ? (
            <ul className="list-none p-0 m-0 space-y-3">
              {filtered.map((business) => (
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
        </section>
      </main>

      <LocalCommerceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onExplore={() => goToDelivery()}
      />
    </div>
  );
};

export default BrandHomePage;
