const SIZES = {
  sm: { box: "w-7 h-7", img: "w-5 h-5" },
  md: { box: "w-8 h-8", img: "w-6 h-6" },
  lg: { box: "w-9 h-9", img: "w-7 h-7" },
};

const Logo = ({ size = "md", className = "" }) => {
  const { box, img } = SIZES[size] || SIZES.md;
  return (
    <span className={`grid place-items-center shrink-0 rounded-ate-md bg-ate-bg-badge ${box} ${className}`}>
      <img src="/images/fillogo.svg" alt="Aytencargo" className={`${img} object-contain`} />
    </span>
  );
};

export default Logo;
