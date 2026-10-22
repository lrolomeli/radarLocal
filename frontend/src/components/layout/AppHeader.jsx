import { Link } from "react-router-dom";
import { ChevronLeft, Menu } from "lucide-react";
import { APP_NAME } from "../../config.js";
import { useBack } from "../../hooks/useBack.js";
import Logo from "./Logo.jsx";

const AppHeader = ({ showBack, title, onOpenMenu }) => {
  const goBack = useBack();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 h-14 bg-ate-bg-page/95 backdrop-blur border-b border-ate-border">
      {showBack ? (
        <button
          type="button"
          onClick={goBack}
          aria-label="Regresar"
          className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
        >
          <ChevronLeft size={20} />
        </button>
      ) : (
        <Link to="/" className="flex items-center gap-2 no-underline text-ate-black">
          <Logo size="md" />
          <span className="font-bold tracking-tight text-[15px]">{APP_NAME}</span>
        </Link>
      )}

      {showBack && title ? (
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
