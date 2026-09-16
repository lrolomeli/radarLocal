import { Link } from "react-router-dom";
import { Truck, Store, MapPin } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";

const HomePage = () => {
  const { isLoggedIn, user } = useAuth();
  const firstName = user?.first_name || "invitado";

  return (
    <main className="min-h-screen bg-ate-bg-page flex flex-col px-5 pt-6 pb-10 animate-fade-slide-up">
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-2 text-ate-black">
          <span className="grid place-items-center w-9 h-9 rounded-ate-md bg-ate-black text-white">
            <Truck size={20} />
          </span>
          <span className="font-bold tracking-tight text-[17px]">Ay! Te Encargo</span>
        </div>
        {isLoggedIn ? (
          <Link to="/cuenta" className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-sm font-medium text-ate-text-primary px-3">
            {firstName}
          </Link>
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/auth/login" className="ue-touch-target rounded-ate-lg text-ate-sm font-semibold text-ate-text-primary px-3">
              Entrar
            </Link>
            <Link to="/auth/register" className="ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 grid place-items-center">
              Registrarme
            </Link>
          </div>
        )}
      </header>

      <section className="mb-8">
        <h1 className="text-ate-3xl font-bold text-ate-text-primary leading-tight">
          Compra local,<br />te lo llevamos.
        </h1>
        <p className="text-ate-sm text-ate-text-secondary mt-2">
          Tiendas, frutas, abarrotes y más cerca de tu casa.
        </p>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-5 mb-4 text-center">
        <Store className="mx-auto mb-2 text-ate-black" size={28} />
        <h2 className="text-ate-md font-semibold text-ate-text-primary">Directorio de negocios</h2>
        <p className="text-ate-xs text-ate-text-hint mt-1">Disponible en la siguiente fase</p>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-5 mb-4 text-center">
        <MapPin className="mx-auto mb-2 text-ate-black" size={28} />
        <h2 className="text-ate-md font-semibold text-ate-text-primary">Mapa de comercios</h2>
        <p className="text-ate-xs text-ate-text-hint mt-1">Disponible en la siguiente fase</p>
      </section>
    </main>
  );
};

export default HomePage;