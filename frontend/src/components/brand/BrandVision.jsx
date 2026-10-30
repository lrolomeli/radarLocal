import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { BRAND_NAME } from "../../config.js";
import SuggestionButton from "../suggestions/SuggestionButton.jsx";

const BrandVision = () => (
  <section className="px-4 pb-10">
    <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-5">
      <span className="grid place-items-center w-11 h-11 rounded-full bg-ate-bg-badge">
        <Heart size={20} className="text-ate-text-primary" />
      </span>
      <p className="text-ate-2xs font-semibold uppercase tracking-wide text-ate-amber mt-3 mb-0">
        Un emprendimiento que apenas comienza
      </p>
      <h2 className="font-ate-display text-ate-xl leading-snug text-ate-text-primary mt-2 mb-0">
        El delivery del futuro se construye con todos.
      </h2>
      <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
        En {BRAND_NAME} creemos que pedir a domicilio puede ser justo para quien compra, para
        quien vende y para quien reparte. Estamos empezando y queremos hacerlo distinto: ingresos
        dignos para negocios y repartidores, precios claros y decisiones que se toman escuchando.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <SuggestionButton label="Cuéntanos qué mejorarías" className="w-full" />
        <Link
          to="/nosotros"
          className="ue-touch-target inline-flex items-center justify-center rounded-ate-pill border border-ate-border bg-ate-bg-card px-4 py-2.5 text-ate-xs font-semibold text-ate-text-link no-underline hover:bg-ate-bg-badge"
        >
          Conoce nuestra historia
        </Link>
      </div>
    </div>
  </section>
);

export default BrandVision;
