import { BRAND_NAME } from "../../config.js";

const BrandImage = () => (
  <section className="px-4 pb-4">
    <img
      src="/images/aytencargo.jpg"
      alt={`Repartidor de ${BRAND_NAME} con mochila de entrega en bicicleta`}
      className="w-full aspect-square object-cover rounded-ate-lg border border-ate-border"
      loading="lazy"
    />
  </section>
);

export default BrandImage;
