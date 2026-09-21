import { BRAND_NAME } from "../../config.js";
import Logo from "../layout/Logo.jsx";

const BrandFooter = () => (
  <footer className="border-t border-ate-border px-5 py-8 text-center">
    <div className="flex items-center justify-center gap-2">
      <Logo size="md" />
      <span className="font-bold text-ate-sm text-ate-text-primary">{BRAND_NAME}</span>
    </div>
    <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">Hecho en Jalisco, México</p>
  </footer>
);

export default BrandFooter;
