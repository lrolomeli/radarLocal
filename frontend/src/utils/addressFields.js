export const ADDRESS_FIELDS = [
  { key: "label", label: "Etiqueta", placeholder: "Ej. Casa, Oficina, Mamá" },
  { key: "zip", label: "Código postal *", placeholder: "Ej. 44100", type: "tel", maxLength: 5 },
  { key: "city", label: "Ciudad", placeholder: "Ej. Guadalajara" },
  { key: "colonia", label: "Colonia", placeholder: "Ej. Centro" },
  { key: "street", label: "Calle *", placeholder: "Ej. Av. Revolución" },
  { key: "ext_num", label: "Número exterior *", placeholder: "Ej. 123" },
  { key: "int_num", label: "Número interior", placeholder: "Ej. 4B", maxLength: 20 },
  { key: "notes", label: "Notas", placeholder: "Ej. Casa azul, portón negro", multiline: true, rows: 3, maxLength: 300 },
];

export const BUSINESS_ADDRESS_FIELDS = ADDRESS_FIELDS.filter(
  (f) => !["label", "int_num", "notes"].includes(f.key)
);

export const WIZARD_ADDRESS_FIELDS = [
  "street",
  "ext_num",
  "zip",
  "colonia",
  "city",
  "int_num",
  "label",
  "notes",
]
  .map((key) => ADDRESS_FIELDS.find((field) => field.key === key))
  .filter(Boolean);

export const formatAddress = (a) =>
  [a.street, a.ext_num, a.int_num && `Int. ${a.int_num}`, a.colonia, a.city, a.zip]
    .filter(Boolean)
    .join(", ");
