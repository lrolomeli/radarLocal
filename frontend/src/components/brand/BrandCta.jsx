import { Truck } from "lucide-react";
import { deliveryLink } from "../../config.js";

const BrandCta = () => (
  <section className="mx-5 mb-10 rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
    <h2 className="font-ate-display text-ate-2xl leading-tight text-ate-text-primary m-0">
      Tu primer pedido está a un toque.
    </h2>
    <a
      href={deliveryLink()}
      className="mt-5 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold px-6 inline-flex items-center justify-center gap-2 no-underline"
    >
      <Truck size={17} /> Pedir ahora
    </a>
  </section>
);

export default BrandCta;
