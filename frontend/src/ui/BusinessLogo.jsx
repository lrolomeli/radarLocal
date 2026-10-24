import { Store } from "lucide-react";

const BusinessLogo = ({
  logo,
  alt = "",
  className = "",
  imgClassName = "object-contain",
  iconSize = 18,
  iconClassName = "text-ate-text-primary",
  fallbackBg = true,
}) => {
  if (logo) {
    return (
      <span className={`grid place-items-center shrink-0 overflow-hidden ${className}`}>
        <img src={logo} alt={alt} loading="lazy" className={`w-full h-full ${imgClassName}`}  decoding="async" />
      </span>
    );
  }

  return (
    <span
      className={`grid place-items-center shrink-0 overflow-hidden ${fallbackBg ? "bg-ate-bg-badge" : ""} ${className}`}
    >
      <Store size={iconSize} className={iconClassName} />
    </span>
  );
};

export default BusinessLogo;
