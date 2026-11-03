import analyticsRepo from "../repositories/analyticsRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import { ValidationError } from "../errors/AppError.js";
import { previousPeriod, diffDays, round2, toNumber } from "../../helpers/analytics.js";
import { buildInsights, change, pct } from "./analyticsInsights.js";

const ZERO_TOTALS = {
  orders: 0, customers: 0, app_sales: 0, app_collected: 0, commission_revenue: 0,
  business_revenue: 0, platform_revenue: 0, subsidies: 0, risk_fees: 0,
  avg_ticket: 0, avg_delivery_minutes: 0,
};

const ZERO_EXTERNAL = {
  sales_count: 0,
  revenue: 0,
  cost: 0,
  gross_margin: 0,
  unattributed: 0,
  missing_cost: 0,
};

const validateFilters = (filters) => {
  if (filters.from && filters.to && filters.from > filters.to) {
    throw new ValidationError("La fecha inicial no puede ser mayor que la final", "invalid_period");
  }
};

const periodDays = (filters) => {
  if (filters.from && filters.to) return Math.max(diffDays(filters.from, filters.to), 1);
  return 365;
};

const mapNumbers = (row) => {
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    result[key] = typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
  }
  return result;
};

const normalizeBucket = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
};

const deriveKpis = ({ totals, previousTotals, external, previousExternal, lost, created }) => {
  const totalSales = totals.app_sales + external.revenue;
  const lostOrders = lost.cancelled + lost.unfulfilled;
  const takeRate = totals.app_sales ? (totals.platform_revenue / totals.app_sales) * 100 : 0;
  const externalMarginPct = external.revenue
    ? (external.gross_margin / external.revenue) * 100
    : 0;

  return {
    app_sales: round2(totals.app_sales),
    app_collected: round2(totals.app_collected),
    external_revenue: round2(external.revenue),
    external_cost: round2(external.cost),
    external_gross_margin: round2(external.gross_margin),
    external_margin_pct: round2(externalMarginPct),
    total_sales: round2(totalSales),
    orders: totals.orders,
    customers: totals.customers,
    avg_ticket: round2(totals.avg_ticket),
    platform_revenue: round2(totals.platform_revenue),
    commission_revenue: round2(totals.commission_revenue),
    business_revenue: round2(totals.business_revenue),
    subsidies: round2(totals.subsidies),
    contribution_margin: round2(totals.platform_revenue - totals.subsidies),
    take_rate: round2(takeRate),
    avg_delivery_minutes: round2(totals.avg_delivery_minutes),
    lost_orders: lostOrders,
    lost_sales: round2(lost.lost_sales),
    lost_rate: created.created ? round2((lostOrders / created.created) * 100) : 0,
    created_orders: created.created,
    growth: {
      app_sales: round2(change(totals.app_sales, previousTotals.app_sales)),
      external_revenue: round2(change(external.revenue, previousExternal.revenue)),
      orders: round2(change(totals.orders, previousTotals.orders)),
      avg_ticket: round2(change(totals.avg_ticket, previousTotals.avg_ticket)),
      platform_revenue: round2(change(totals.platform_revenue, previousTotals.platform_revenue)),
    },
  };
};

const computeValuation = ({ totals, settings, days, external, previousTotals }) => {
  const revenueLow = toNumber(settings.valuation_revenue_multiple_low) || 2;
  const revenueHigh = toNumber(settings.valuation_revenue_multiple_high) || 6;
  const gmvLow = toNumber(settings.valuation_gmv_multiple_low) || 0.3;
  const gmvHigh = toNumber(settings.valuation_gmv_multiple_high) || 1;

  const annualizedRevenue = (totals.platform_revenue / days) * 365;
  const annualizedGmv = (totals.app_sales / days) * 365;
  const takeRate = totals.app_sales ? (totals.platform_revenue / totals.app_sales) * 100 : 0;
  const frequency = totals.customers ? totals.orders / totals.customers : 0;
  const annualizedFrequency = frequency * (365 / days);
  const ltvProxy = totals.avg_ticket * annualizedFrequency * (takeRate / 100);

  const revenueRange = {
    low: round2(annualizedRevenue * Math.min(revenueLow, revenueHigh)),
    high: round2(annualizedRevenue * Math.max(revenueLow, revenueHigh)),
  };
  const gmvRange = {
    low: round2(annualizedGmv * Math.min(gmvLow, gmvHigh)),
    high: round2(annualizedGmv * Math.max(gmvLow, gmvHigh)),
  };
  const low = Math.min(revenueRange.low, gmvRange.low);
  const high = Math.max(revenueRange.high, gmvRange.high);

  return {
    period_days: days,
    annualized_revenue: round2(annualizedRevenue),
    annualized_gmv: round2(annualizedGmv),
    take_rate: round2(takeRate),
    ltv_proxy: round2(ltvProxy),
    revenue_range: revenueRange,
    gmv_range: gmvRange,
    range: { low: round2(low), high: round2(high) },
    multiples: {
      revenue_low: revenueLow,
      revenue_high: revenueHigh,
      gmv_low: gmvLow,
      gmv_high: gmvHigh,
    },
    growth: {
      revenue: round2(change(totals.platform_revenue, previousTotals.platform_revenue)),
      gmv: round2(change(totals.app_sales, previousTotals.app_sales)),
    },
    external_revenue: round2(external.revenue),
    disclaimer:
      "Estimación orientativa basada en múltiplos configurables sobre ingreso y GMV anualizados. No es una valuación financiera formal.",
  };
};

async function getOverview(db, filters) {
  validateFilters(filters);
  const previous = previousPeriod(filters.from, filters.to);
  const previousFilters = previous.from ? { ...filters, ...previous } : null;

  const [
    totals,
    previousTotals,
    external,
    previousExternal,
    lost,
    created,
    collected,
    series,
    products,
    demand,
    retention,
    businesses,
    settings,
  ] = await Promise.all([
    analyticsRepo.getOrderTotals(db, filters),
    previousFilters ? analyticsRepo.getOrderTotals(db, previousFilters) : ZERO_TOTALS,
    analyticsRepo.getExternalTotals(db, filters),
    previousFilters ? analyticsRepo.getExternalTotals(db, previousFilters) : ZERO_EXTERNAL,
    analyticsRepo.getLostTotals(db, filters),
    analyticsRepo.getCreatedTotals(db, filters),
    analyticsRepo.getCollectedBusinessCommission(db, filters),
    analyticsRepo.getSeries(db, filters),
    analyticsRepo.getTopProducts(db, filters, 5),
    analyticsRepo.getDemand(db, filters),
    analyticsRepo.getRetention(db, filters),
    analyticsRepo.getBusinessSales(db, filters),
    settingsRepo.getAll(db),
  ]);

  const kpis = deriveKpis({ totals, previousTotals, external, previousExternal, lost, created });
  if (!previous.from) {
    kpis.growth = {
      app_sales: 0,
      external_revenue: 0,
      orders: 0,
      avg_ticket: 0,
      platform_revenue: 0,
    };
  }
  kpis.business_commission_collected = round2(collected.collected);
  kpis.business_commission_accrued = kpis.commission_revenue;

  const days = periodDays(filters);
  const valuation = computeValuation({ totals, settings, days, external, previousTotals });

  const insights = buildInsights({
    totals,
    previousTotals,
    external,
    lost,
    products,
    demand,
    retention,
    businesses,
    valuation,
  });

  return {
    period: {
      from: filters.from || null,
      to: filters.to || null,
      granularity: filters.granularity,
      previous_from: previous.from || null,
      previous_to: previous.to || null,
      all: Boolean(filters.allRange),
    },
    kpis,
    series: series.map((row) => ({
      bucket: normalizeBucket(row.bucket),
      orders: Number(row.orders) || 0,
      app_sales: Number(row.app_sales) || 0,
      app_collected: Number(row.app_collected) || 0,
      platform_revenue: Number(row.platform_revenue) || 0,
      external_count: Number(row.external_count) || 0,
      external_revenue: Number(row.external_revenue) || 0,
      external_cost: Number(row.external_cost) || 0,
    })),
    top_products: products.map(mapNumbers),
    insights,
    valuation,
  };
}

const monthOffset = (cohortMonth, activityMonth) => {
  const start = new Date(`${normalizeBucket(cohortMonth)}T00:00:00Z`);
  const end = new Date(`${normalizeBucket(activityMonth)}T00:00:00Z`);
  return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
};

async function getGrowth(db, filters) {
  validateFilters(filters);
  const previous = previousPeriod(filters.from, filters.to);
  const previousFilters = previous.from ? { ...filters, ...previous } : null;

  const [totals, previousTotals, retention, cohortRows] = await Promise.all([
    analyticsRepo.getOrderTotals(db, filters),
    previousFilters ? analyticsRepo.getOrderTotals(db, previousFilters) : ZERO_TOTALS,
    analyticsRepo.getRetention(db, filters),
    analyticsRepo.getCohorts(db),
  ]);

  const repeatRate = retention.customers
    ? (retention.repeat_customers / retention.customers) * 100
    : 0;

  const cohortMap = new Map();
  for (const row of cohortRows) {
    const month = normalizeBucket(row.cohort_month);
    if (!cohortMap.has(month)) {
      cohortMap.set(month, {
        month,
        size: Number(row.size) || 0,
        values: [],
      });
    }
    cohortMap.get(month).values.push({
      offset: monthOffset(row.cohort_month, row.activity_month),
      activity_month: normalizeBucket(row.activity_month),
      customers: Number(row.customers) || 0,
      pct: Number(row.pct) || 0,
    });
  }

  return {
    period: {
      from: filters.from || null,
      to: filters.to || null,
      previous_from: previous.from || null,
      previous_to: previous.to || null,
    },
    kpis: {
      customers: retention.customers,
      new_customers: retention.new_customers,
      returning_customers: retention.returning_customers,
      repeat_customers: retention.repeat_customers,
      repeat_rate: round2(repeatRate),
      orders_per_customer: round2(retention.orders_per_customer),
      orders: totals.orders,
      avg_ticket: round2(totals.avg_ticket),
      growth_orders: round2(change(totals.orders, previousTotals.orders)),
      growth_customers: round2(change(totals.customers, previousTotals.customers)),
      growth_avg_ticket: round2(change(totals.avg_ticket, previousTotals.avg_ticket)),
    },
    cohorts: Array.from(cohortMap.values()),
  };
}

const hoursSummary = (demand) => {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, sales: 0 }));
  for (const row of demand) {
    const hour = Number(row.hour);
    if (hour >= 0 && hour < 24) {
      hours[hour].orders += Number(row.orders) || 0;
      hours[hour].sales += Number(row.sales) || 0;
    }
  }
  return hours;
};

const daysSummary = (demand) => {
  const days = Array.from({ length: 7 }, (_, dow) => ({ dow, orders: 0, sales: 0 }));
  for (const row of demand) {
    const dow = Number(row.dow);
    if (dow >= 0 && dow < 7) {
      days[dow].orders += Number(row.orders) || 0;
      days[dow].sales += Number(row.sales) || 0;
    }
  }
  return days;
};

async function getOperations(db, filters) {
  validateFilters(filters);
  const [totals, products, unsold, demand, zones, lost, reasons, external] = await Promise.all([
    analyticsRepo.getOrderTotals(db, filters),
    analyticsRepo.getTopProducts(db, filters, 20),
    analyticsRepo.getUnsoldProducts(db, filters, 30),
    analyticsRepo.getDemand(db, filters),
    analyticsRepo.getZones(db, filters, 10),
    analyticsRepo.getLostTotals(db, filters),
    analyticsRepo.getLostReasons(db, filters, 10),
    analyticsRepo.getExternalTotals(db, filters),
  ]);

  const totalProductRevenue =
    Number(products[0]?.total_revenue) ||
    products.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
  const top3Revenue = products
    .slice(0, 3)
    .reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
  const hours = hoursSummary(demand);
  const days = daysSummary(demand);
  const peakHour = hours.reduce((best, item) => (item.orders > best.orders ? item : best), hours[0]);
  const peakDay = days.reduce((best, item) => (item.orders > best.orders ? item : best), days[0]);

  return {
    period: { from: filters.from || null, to: filters.to || null },
    kpis: {
      orders: totals.orders,
      app_sales: round2(totals.app_sales),
      avg_ticket: round2(totals.avg_ticket),
      avg_delivery_minutes: round2(totals.avg_delivery_minutes),
      products_sold: products.length,
      unsold_products: unsold.length,
      top3_share: totalProductRevenue ? round2((top3Revenue / totalProductRevenue) * 100) : 0,
      peak_hour: peakHour?.hour ?? null,
      peak_day: peakDay?.dow ?? null,
      lost_orders: lost.cancelled + lost.unfulfilled,
      lost_sales: round2(lost.lost_sales),
      external_revenue: round2(external.revenue),
    },
    products: products.map((row) => {
      const revenue = Number(row.revenue) || 0;
      return {
        product_id: row.product_id,
        name: row.name,
        units: Number(row.units) || 0,
        revenue: round2(revenue),
        orders: Number(row.orders) || 0,
        share: totalProductRevenue ? round2((revenue / totalProductRevenue) * 100) : 0,
      };
    }),
    unsold_products: unsold,
    demand: {
      hours,
      days,
    },
    zones: zones.map(mapNumbers),
    lost: {
      cancelled: lost.cancelled,
      unfulfilled: lost.unfulfilled,
      lost_sales: round2(lost.lost_sales),
      reasons,
    },
  };
}

const businessHealth = (row, trend) => {
  if (!row.orders) return "sin_ventas";
  if (row.last_sale && Date.now() - new Date(row.last_sale).getTime() > 30 * 24 * 60 * 60 * 1000) {
    return "sin_pedidos_recientes";
  }
  if (trend <= -20) return "en_riesgo";
  if (trend >= 20) return "creciendo";
  return "estable";
};

async function getBusinesses(db, filters) {
  validateFilters(filters);
  const previous = previousPeriod(filters.from, filters.to);
  const previousFilters = previous.from ? { ...filters, ...previous } : null;

  const [current, previousRows, externalByBusiness, externalTotals] = await Promise.all([
    analyticsRepo.getBusinessSales(db, filters),
    previousFilters
      ? analyticsRepo.getBusinessSales(db, previousFilters)
      : Promise.resolve([]),
    analyticsRepo.getExternalByBusiness(db, filters),
    analyticsRepo.getExternalTotals(db, filters),
  ]);

  const previousMap = new Map(previousRows.map((row) => [row.id, Number(row.app_sales) || 0]));
  const externalMap = new Map(
    externalByBusiness.map((row) => [
      row.business_id,
      {
        sales: Number(row.sales_count) || 0,
        revenue: Number(row.revenue) || 0,
        cost: Number(row.cost) || 0,
        gross_margin: Number(row.gross_margin) || 0,
      },
    ])
  );

  const businesses = current.map((row) => {
    const appSales = Number(row.app_sales) || 0;
    const previousSales = previousMap.get(row.id) || 0;
    const trend = previousFilters ? round2(change(appSales, previousSales)) : 0;
    const external = externalMap.get(row.id) || {
      sales: 0,
      revenue: 0,
      cost: 0,
      gross_margin: 0,
    };
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      orders: Number(row.orders) || 0,
      app_sales: round2(appSales),
      avg_ticket: round2(row.avg_ticket),
      platform_revenue: round2(row.platform_revenue),
      business_fees: round2(row.business_fees),
      subsidies: round2(row.subsidies),
      external_sales: external.sales,
      external_revenue: round2(external.revenue),
      external_cost: round2(external.cost),
      external_gross_margin: round2(external.gross_margin),
      total_value: round2(appSales + external.revenue),
      trend,
      last_sale: row.last_sale,
      health: businessHealth(
        { orders: Number(row.orders) || 0, last_sale: row.last_sale },
        trend
      ),
    };
  });

  businesses.sort((a, b) => b.total_value - a.total_value);

  return {
    period: { from: filters.from || null, to: filters.to || null },
    businesses,
    unattributed_external: {
      revenue: round2(externalTotals.revenue),
      sales: externalTotals.sales_count,
    },
  };
}

async function getValuation(db, filters) {
  validateFilters(filters);
  const previous = previousPeriod(filters.from, filters.to);
  const previousFilters = previous.from ? { ...filters, ...previous } : null;

  const [totals, previousTotals, external, settings] = await Promise.all([
    analyticsRepo.getOrderTotals(db, filters),
    previousFilters ? analyticsRepo.getOrderTotals(db, previousFilters) : ZERO_TOTALS,
    analyticsRepo.getExternalTotals(db, filters),
    settingsRepo.getAll(db),
  ]);

  const days = periodDays(filters);
  const valuation = computeValuation({ totals, settings, days, external, previousTotals });
  if (!previousFilters) valuation.growth = { revenue: 0, gmv: 0 };
  return {
    period: {
      from: filters.from || null, to: filters.to || null, days,
      previous_from: previous.from || null, previous_to: previous.to || null,
    },
    ...valuation,
    kpis: {
      app_sales: round2(totals.app_sales), platform_revenue: round2(totals.platform_revenue),
      external_revenue: round2(external.revenue), orders: totals.orders,
      customers: totals.customers, avg_ticket: round2(totals.avg_ticket),
    },
  };
}

export { getOverview, getGrowth, getOperations, getBusinesses, getValuation, pct };
export default { getOverview, getGrowth, getOperations, getBusinesses, getValuation };
