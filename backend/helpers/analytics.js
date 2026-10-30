const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const GRANULARITIES = new Set(["day", "week", "month"]);

const parseDate = (value) => {
  const text = String(value || "").trim();
  return DATE_RE.test(text) ? text : undefined;
};

const todayInMexico = () => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
};

const addDays = (date, days) => {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const diffDays = (from, to) => {
  const start = new Date(`${from}T00:00:00Z`).getTime();
  const end = new Date(`${to}T00:00:00Z`).getTime();
  return Math.round((end - start) / 86400000) + 1;
};

const previousPeriod = (from, to) => {
  if (!from || !to) return { from: undefined, to: undefined };
  const days = diffDays(from, to);
  return { from: addDays(from, -days), to: addDays(from, -1) };
};

const resolveGranularity = (from, to, requested) => {
  const value = String(requested || "").trim();
  if (GRANULARITIES.has(value)) return value;
  if (!from || !to) return "month";
  const days = diffDays(from, to);
  if (days <= 62) return "day";
  if (days <= 180) return "week";
  return "month";
};

const defaultRange = () => {
  const to = todayInMexico();
  return { from: addDays(to, -29), to };
};

const parseAnalyticsFilters = (query = {}) => {
  const allRange = query.all === "1" || query.all === "true";
  let from = parseDate(query.from);
  let to = parseDate(query.to);
  if (!allRange && !from && !to) {
    const range = defaultRange();
    from = range.from;
    to = range.to;
  }
  const rawBusiness = parseInt(query.business_id, 10);
  const businessId = Number.isInteger(rawBusiness) && rawBusiness > 0 ? rawBusiness : undefined;
  return {
    from,
    to,
    businessId,
    allRange,
    granularity: resolveGranularity(from, to, query.granularity),
  };
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => Number(value) || 0;

export {
  parseDate,
  todayInMexico,
  addDays,
  diffDays,
  previousPeriod,
  resolveGranularity,
  defaultRange,
  parseAnalyticsFilters,
  round2,
  toNumber,
};
export default {
  parseDate,
  todayInMexico,
  addDays,
  diffDays,
  previousPeriod,
  resolveGranularity,
  defaultRange,
  parseAnalyticsFilters,
  round2,
  toNumber,
};
