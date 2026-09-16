export const FALLBACK_UNITS = [
  { key: "pieces", name: "Pieza", short_label: "pz", step: 1, decimals: 0 },
  { key: "kg", name: "Kilo", short_label: "kg", step: 0.25, decimals: 2 },
  { key: "l", name: "Litro", short_label: "l", step: 0.25, decimals: 2 },
  { key: "ml", name: "Mililitro", short_label: "ml", step: 1, decimals: 0 },
  { key: "caja", name: "Caja", short_label: "cja", step: 1, decimals: 0 },
];

export const findUnit = (key, units = []) =>
  units.find((u) => u.key === key) ||
  FALLBACK_UNITS.find((u) => u.key === key) ||
  FALLBACK_UNITS[0];

export const unitShort = (key, units) => findUnit(key, units).short_label;

export const formatPrice = (value) => {
  const n = Number(value);
  if (value === null || value === undefined || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n);
};

export const priceWithUnit = (product, units) =>
  `${formatPrice(product.price)} / ${unitShort(product.unit_key, units)}`;
