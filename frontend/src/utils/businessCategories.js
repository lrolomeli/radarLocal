export const BUSINESS_CATEGORIES = [
  { key: "abarrotes", label: "Abarrotes" },
  { key: "frutas-verduras", label: "Frutas y verduras" },
  { key: "carnes", label: "Carnes" },
  { key: "panaderia", label: "Panadería" },
  { key: "bebidas", label: "Bebidas" },
  { key: "farmacia", label: "Farmacia" },
  { key: "restaurantes", label: "Restaurantes" },
  { key: "otros", label: "Otros" },
];

export const categoryLabel = (key) =>
  BUSINESS_CATEGORIES.find((category) => category.key === key)?.label || key;
