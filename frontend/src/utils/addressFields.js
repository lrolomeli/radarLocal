export const ADDRESS_FIELDS = [
  { key: "label", label: "Etiqueta", placeholder: "Ej. Casa, Oficina, Mamá" },
  { key: "zip", label: "Código postal *", placeholder: "Ej. 44100", type: "tel", maxLength: 5 },
  { key: "city", label: "Ciudad", placeholder: "Ej. Guadalajara" },
  { key: "colonia", label: "Colonia", placeholder: "Ej. Centro" },
  { key: "street", label: "Calle *", placeholder: "Ej. Av. Revolución" },
  { key: "ext_num", label: "Número exterior *", placeholder: "Ej. 123" },
];

export const BUSINESS_ADDRESS_FIELDS = ADDRESS_FIELDS.filter((f) => f.key !== "label");