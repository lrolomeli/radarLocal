import { Crosshair, MapPin } from "lucide-react";
import { BRAND_NAME } from "../../config.js";
import BrandImage from "../brand/BrandImage.jsx";

const CHIPS = ["Sin cuenta para explorar", "Precio justo", "Reparto digno"];

const HomeHero = ({ isLoggedIn, firstName, hasLocation, onLocate }) => (
  <section className="px-4 pt-4 pb-3 text-center">
    {isLoggedIn ? (
      <>
        <h1 className="font-ate-display text-ate-2xl leading-tight text-ate-text-primary m-0">
          Hola{firstName ? `, ${firstName}` : ""}.
        </h1>
        <p className="text-ate-sm text-ate-text-secondary mt-1.5 mb-0">
          ¿Qué se te antoja hoy?
        </p>
      </>
    ) : (
      <>
        <span className="inline-flex items-center rounded-ate-pill bg-ate-ink px-3 py-1 text-ate-2xs font-semibold uppercase tracking-wide text-ate-white">
          El delivery tapatío
        </span>
        <h1 className="font-ate-display text-ate-3xl leading-tight text-ate-text-primary mt-4 mb-2">
          El delivery de tu vecindario.
        </h1>
        <p className="text-ate-sm text-ate-text-secondary max-w-sm mx-auto m-0">
          Pide a los negocios locales de tu colonia y recibe en tu puerta con {BRAND_NAME}.
        </p>
        <ul className="list-none p-0 m-0 mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1">
          {CHIPS.map((chip) => (
            <li key={chip} className="text-ate-2xs text-ate-text-secondary">
              · {chip}
            </li>
          ))}
        </ul>
      </>
    )}

    {!isLoggedIn && <BrandImage className="mt-4" />}

    <button
      type="button"
      onClick={onLocate}
      className="mt-5 ue-touch-target rounded-ate-lg bg-ate-ink text-ate-white text-ate-sm font-bold px-5 inline-flex items-center justify-center gap-2"
    >
      {hasLocation ? <MapPin size={18} /> : <Crosshair size={18} />}
      {hasLocation ? "Cambiar ubicación" : "Ver negocios cerca de mí"}
    </button>
  </section>
);

export default HomeHero;
