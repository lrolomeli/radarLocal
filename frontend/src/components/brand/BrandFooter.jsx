import { Link } from "react-router-dom";
import { BRAND_NAME } from "../../config.js";
import Logo from "../layout/Logo.jsx";

const BrandFooter = () => (
  <footer className="border-t border-ate-border px-5 py-8 text-center">
    <div className="flex items-center justify-center gap-2">
      <Logo size="md" />
      <span className="font-bold text-ate-sm text-ate-text-primary">{BRAND_NAME}</span>
    </div>
    <Link
      to="/nosotros"
      className="inline-block text-ate-xs font-semibold text-ate-text-link underline mt-2"
    >
      Conoce nuestra historia
    </Link>
    <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">Hecho en Jalisco, México</p>
  </footer>
);

export default BrandFooter;
