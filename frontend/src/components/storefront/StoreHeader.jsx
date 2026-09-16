import { Link } from "react-router-dom";
import { ChevronLeft, Truck } from "lucide-react";
import { APP_NAME } from "../../config.js";

const StoreHeader = ({ backTo, right, transparent = false }) => (
  <header
    className={`sticky top-0 z-30 flex items-center gap-3 px-4 h-14 ${
      transparent ? "bg-transparent" : "bg-ate-bg-page/95 backdrop-blur border-b border-ate-border"
    }`}
  >
    {backTo ? (
      <Link
        to={backTo}
        aria-label="Regresar"
        className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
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
    <div className="flex-1" />
    {right}
  </header>
);

export default StoreHeader;
