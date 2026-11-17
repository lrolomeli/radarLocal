export const MARKET_CATEGORY_LABELS = {
  bebidas: "Bebidas",
  lacteos: "Lácteos",
  despensa: "Despensa",
  "frutas-verduras": "Frutas y verduras",
  carnes: "Carnes",
  panaderia: "Panadería",
  snacks: "Snacks",
  limpieza: "Limpieza",
  "cuidado-personal": "Cuidado personal",
  otros: "Otros",
};

export const RANK_LABELS = {
  novato: "Novato",
  explorador: "Explorador",
  gallo: "Gallo",
  viejito_sabio: "Viejito Sabio",
};

export const marketCategoryLabel = (key) => MARKET_CATEGORY_LABELS[key] || null;

export const rankLabel = (key) => RANK_LABELS[key] || null;

export const relativeDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  if (diff < -60 * 1000) return "hoy";
  const minutes = Math.round(Math.abs(diff) / 60000);
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `hace ${days} d`;
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(date);
};

export const todayInputValue = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const formatCount = (value) =>
  new Intl.NumberFormat("es-MX").format(Number(value) || 0);
