import { BRAND_NAME } from "../../config.js";

const BrandImage = ({ className = "" }) => (
  <img
    src="/images/aytencargo.jpg"
    alt={`Repartidor de ${BRAND_NAME} con mochila de entrega en bicicleta`}
    className={`w-full aspect-square object-cover rounded-ate-lg border border-ate-border ${className}`}
    loading="lazy"
   decoding="async" />
);

export default BrandImage;
