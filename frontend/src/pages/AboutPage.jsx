import { Link } from "react-router-dom";
import { Heart, MapPin, Store, Wallet } from "lucide-react";
import { BRAND_NAME } from "../config.js";
import { useAuth } from "../contexts/AuthContext.jsx";
import SuggestionButton from "../components/suggestions/SuggestionButton.jsx";

const PRINCIPLES = [
  {
    icon: MapPin,
    title: "Cercanía real",
    text: "Empezamos en Guadalajara y queremos crecer con los negocios de cada vecindario.",
  },
  {
    icon: Store,
    title: "Negocios que crecen",
    text: "Que vender en línea no signifique entregar el margen a la plataforma.",
  },
  {
    icon: Wallet,
    title: "Reparto digno",
    text: "Que el trabajo de repartir alcance para vivir, no solo para sobrevivir.",
  },
  {
    icon: Heart,
    title: "Decisiones escuchando",
    text: "Estamos empezando: las ideas de quienes usan la app definen lo que sigue.",
  },
];

const AboutPage = () => {
  const { isLoggedIn } = useAuth();

  return (
    <main className="px-4 pt-5 pb-10 animate-fade-slide-up">
    <p className="text-ate-2xs font-bold uppercase tracking-wider text-ate-amber m-0">
      Nosotros
    </p>
    <h1 className="font-ate-display text-ate-3xl leading-tight text-ate-text-primary mt-2 mb-0">
      El delivery del futuro empieza en tu vecindario.
    </h1>
    <p className="text-ate-sm text-ate-text-secondary mt-3 mb-0">
      {BRAND_NAME} es un emprendimiento que apenas comienza. Nació en Guadalajara con una idea
      simple: pedir a domicilio debería ser justo para quien compra, para quien vende y para quien
      reparte.
    </p>

    <section className="mt-6 rounded-ate-lg bg-ate-bg-card border border-ate-border p-5">
      <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Cómo empezó</h2>
      <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
        El delivery que conocemos suele dejar a los negocios con márgenes apretados y a los
        repartidores con ingresos que no alcanzan. Nos preguntamos si se podía construir algo
        distinto. {BRAND_NAME} es nuestro primer intento: todavía pequeño, todavía aprendiendo, pero
        con una dirección clara.
      </p>
    </section>

    <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-5">
      <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Nuestra misión</h2>
      <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
        Queremos que todos los negocios cuenten con un servicio de delivery para las personas que
        prefieren invertir su tiempo en otra actividad, sin tener que romper la alcancía para
        pagarlo. También queremos que todos los negocios tengan voz, aunque apenas comiencen, y
        facilitarles el crecimiento para que generen ingresos de forma más eficiente.
      </p>
    </section>

    <section className="mt-4 rounded-ate-lg bg-ate-ink p-5">
      <h2 className="font-ate-display text-ate-xl leading-snug text-ate-white m-0">
        Un reparto digno y un precio justo.
      </h2>
      <p className="text-ate-sm text-ate-white/80 mt-2 mb-0">
        Creemos que un repartidor debe poder vivir de su trabajo y que un negocio local debe crecer
        sin que la plataforma se quede con la mayor parte. Por eso construimos {BRAND_NAME}
        alrededor de un salario justo para todos: ingresos dignos para negocios y repartidores, y
        una plataforma que también pueda sostenerse.
      </p>
      <p className="text-ate-sm text-ate-white/80 mt-2 mb-0">
        Ese es nuestro delivery del futuro: cercano, transparente y justo para todos.
      </p>
    </section>

    <section className="mt-4 rounded-ate-lg bg-ate-bg-card border border-ate-border p-5">
      <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Quiénes somos</h2>
      <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
        Somos un equipo pequeño que está dando sus primeros pasos. No tenemos todas las respuestas
        y no queremos inventarlas: este proyecto se construye escuchando a los negocios, a los
        repartidores y a las personas que piden desde su casa.
      </p>
    </section>

    <section className="mt-6">
      <h2 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-3">
        Nuestros principios
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {PRINCIPLES.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4"
          >
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge mb-2">
              <Icon size={18} className="text-ate-text-primary" />
            </span>
            <h3 className="text-ate-sm font-bold text-ate-text-primary m-0">{title}</h3>
            <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1">{text}</p>
          </div>
        ))}
      </div>
    </section>

    <section className="mt-6 rounded-ate-lg bg-ate-bg-card border border-ate-border p-5 text-center">
      <span className="grid place-items-center w-11 h-11 mx-auto rounded-full bg-ate-bg-badge">
        <Heart size={20} className="text-ate-text-primary" />
      </span>
      <h2 className="text-ate-base font-bold text-ate-text-primary mt-3 mb-0">
        Buzón de sugerencias
      </h2>
      <p className="text-ate-sm text-ate-text-secondary mt-1 mb-0">
        ¿Qué te gustaría incluir o qué podríamos mejorar? Déjanos cualquier comentario para
        ayudarnos a dar un mejor servicio.
      </p>
      <SuggestionButton label="Enviar sugerencia" className="mt-4" />
    </section>

    <p className="text-center text-ate-xs text-ate-text-secondary mt-6 mb-0">
      ¿Tienes un negocio?{" "}
      <Link
        to={isLoggedIn ? "/cuenta/negocios/nuevo" : "/auth/register"}
        state={isLoggedIn ? undefined : { from: "/cuenta/negocios/nuevo" }}
        className="font-semibold text-ate-text-link underline"
      >
        Publica tu negocio en {BRAND_NAME}
      </Link>
    </p>
  </main>
  );
};

export default AboutPage;
