import { Store, ShoppingBag, Wallet } from "lucide-react";

const STEPS = [
  {
    icon: Store,
    title: "Elige tu negocio",
    text: "Encuentra tienditas, fruterías y comercios de tu colonia.",
  },
  {
    icon: ShoppingBag,
    title: "Arma tu pedido",
    text: "Agrega productos y ajusta cantidades como en la tienda.",
  },
  {
    icon: Wallet,
    title: "Paga al recibir",
    text: "Recibe en tu puerta y paga en efectivo al repartidor.",
  },
];

const BrandSteps = () => (
  <section className="px-4 pb-10">
    <h2 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-3">¿Cómo funciona?</h2>
    <div className="grid grid-cols-1 gap-2.5">
      {STEPS.map(({ icon: Icon, title, text }, index) => (
        <div
          key={title}
          className="flex items-start gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3.5"
        >
          <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-primary text-ate-xs font-bold">
            {index + 1}
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary">
              <Icon size={15} /> {title}
            </span>
            <span className="block text-ate-2xs text-ate-text-secondary mt-0.5">{text}</span>
          </span>
        </div>
      ))}
    </div>
  </section>
);

export default BrandSteps;
