import { Link } from "react-router-dom";
import { Store } from "lucide-react";
import { BRAND_NAME } from "../../config.js";

const BusinessCTA = () => (
  <section className="px-4 pb-10">
    <div className="rounded-ate-lg bg-ate-ink p-6 text-center">
      <span className="grid place-items-center w-11 h-11 mx-auto rounded-full bg-ate-bg-card">
        <Store size={20} className="text-ate-ink" />
      </span>
      <h2 className="font-ate-display text-ate-xl leading-snug text-ate-white m-0 mt-3">
        ¿Tienes un negocio?
      </h2>
      <p className="text-ate-sm text-ate-white/80 m-0 mt-1">
        Publícate y vende sin costo en {BRAND_NAME}.
      </p>
      <Link
        to="/auth/register"
        state={{ from: "/cuenta/negocios/nuevo" }}
        className="ue-touch-target mt-4 inline-flex items-center justify-center rounded-ate-pill bg-ate-white text-ate-ink text-ate-sm font-bold px-5 py-3 no-underline"
      >
        Crea tu cuenta y comienza tu solicitud
      </Link>
      <p className="text-ate-2xs text-ate-white/70 m-0 mt-3">
        ¿Ya tienes cuenta?{" "}
        <Link
          to="/auth/login"
          state={{ from: "/cuenta/negocios/nuevo" }}
          className="text-ate-white font-semibold underline"
        >
          Inicia sesión
        </Link>
      </p>
    </div>
  </section>
);

export default BusinessCTA;
