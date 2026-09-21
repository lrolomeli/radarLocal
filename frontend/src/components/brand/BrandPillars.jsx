import { Store, Wallet, Heart, MapPin } from "lucide-react";

const PILLARS = [
  {
    icon: Store,
    title: "Todos los comercios",
    text: "Sin excepción: cualquier negocio de tu vecindario puede vender con nosotros.",
  },
  {
    icon: Wallet,
    title: "Precio justo",
    text: "Entrega accesible, sin sobreprecios que espanten a nadie.",
  },
  {
    icon: Heart,
    title: "Reparto digno",
    text: "Buscamos un salario justo para cada repartidor.",
  },
  {
    icon: MapPin,
    title: "Cerca de ti",
    text: "Repartidores de tu zona, entregas en minutos.",
  },
];

const BrandPillars = () => (
  <section className="px-5 pb-10">
    <h2 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-4">Por qué Aytencargo</h2>

    <div className="grid grid-cols-2 gap-3">
      {PILLARS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge mb-2">
            <Icon size={17} className="text-ate-text-primary" />
          </span>
          <h3 className="text-ate-sm font-bold text-ate-text-primary m-0">{title}</h3>
          <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1">{text}</p>
        </div>
      ))}
    </div>
  </section>
);

export default BrandPillars;
