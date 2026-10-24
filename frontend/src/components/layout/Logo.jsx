const SIZES = {
  sm: "w-5 h-5",
  md: "w-6 h-6",
  lg: "w-7 h-7",
};

const Logo = ({ size = "md", className = "" }) => (
  <img
    src="/images/fillogo.svg"
    alt="Aytencargo"
    className={`shrink-0 object-contain ${SIZES[size] || SIZES.md} ${className}`}
   decoding="async" />
);

export default Logo;
