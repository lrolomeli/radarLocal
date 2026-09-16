import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Menu, Truck } from "lucide-react";
import { APP_NAME } from "../../config.js";

const AppHeader = ({ backTo, title, onOpenMenu }) => {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 h-14 bg-ate-bg-page/95 backdrop-blur border-b border-ate-border">
      {backTo === "back" ? (
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Regresar"
          className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
        >
          <ChevronLeft size={20} />
        </button>
      ) : backTo ? (
        <Link
          to={backTo}
          aria-label="Regresar"
          className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
        >
          <ChevronLeft size={20} />
        </Link>
      ) : (
        <Link to="/" className="flex items-center gap-2 no-underline text-ate-black">
          <span className="grid place-items-center w-8 h-8 rounded-ate-md bg-ate-black text-white">
            <Truck size={18} />
          </span>
          <span className="font-bold tracking-tight text-[15px]">{APP_NAME}</span>
        </Link>
      )}

      {backTo && title ? (
        <span className="flex-1 min-w-0 text-ate-base font-bold text-ate-text-primary truncate">
          {title}
        </span>
      ) : (
        <div className="flex-1" />
      )}

      <div id="app-header-slot" className="flex items-center gap-2" />

      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Abrir menú"
        className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
      >
        <Menu size={20} />
      </button>
    </header>
  );
};

export default AppHeader;
