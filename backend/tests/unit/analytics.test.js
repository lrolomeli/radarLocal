import { describe, expect, it } from "@jest/globals";
import {
  diffDays,
  parseAnalyticsFilters,
  previousPeriod,
  resolveGranularity,
} from "../../helpers/analytics.js";
import { buildInsights } from "../../src/services/analyticsInsights.js";

describe("analytics helpers", () => {
  it("calcula la duración y el periodo anterior", () => {
    expect(diffDays("2026-10-01", "2026-10-10")).toBe(10);
    expect(previousPeriod("2026-10-11", "2026-10-20")).toEqual({
      from: "2026-10-01",
      to: "2026-10-10",
    });
  });

  it("elige granularidad según el rango", () => {
    expect(resolveGranularity("2026-10-01", "2026-10-10")).toBe("day");
    expect(resolveGranularity("2026-01-01", "2026-05-31")).toBe("week");
    expect(resolveGranularity("2024-01-01", "2026-01-01")).toBe("month");
    expect(resolveGranularity(undefined, undefined, "week")).toBe("week");
  });

  it("aplica 30 días por defecto y respeta todo el historial", () => {
    const defaultFilters = parseAnalyticsFilters({});
    expect(defaultFilters.from).toBeTruthy();
    expect(defaultFilters.to).toBeTruthy();
    expect(diffDays(defaultFilters.from, defaultFilters.to)).toBe(30);

    const all = parseAnalyticsFilters({ all: "1" });
    expect(all.from).toBeUndefined();
    expect(all.to).toBeUndefined();
    expect(all.allRange).toBe(true);
  });
});

describe("analytics insights", () => {
  const totals = {
    app_sales: 1000,
    orders: 10,
    avg_ticket: 100,
    platform_revenue: 20,
    customers: 5,
  };
  const previousTotals = {
    app_sales: 800,
    orders: 8,
    avg_ticket: 100,
    platform_revenue: 16,
    customers: 4,
  };
  const external = {
    revenue: 500,
    cost: 300,
    gross_margin: 200,
    unattributed: 1,
    missing_cost: 1,
  };
  const lost = { cancelled: 1, unfulfilled: 1 };
  const products = [{ revenue: 600 }, { revenue: 100 }, { revenue: 50 }];
  const demand = [{ hour: 19, orders: 5 }, { hour: 20, orders: 3 }];
  const retention = { customers: 5, repeat_customers: 1 };
  const businesses = [{ app_sales: 0, last_sale: null }];
  const valuation = {
    annualized_revenue: 100000,
    annualized_gmv: 400000,
    range: { low: 200000, high: 600000 },
  };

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

  it("genera insights de crecimiento, monetización y datos", () => {
    const ids = insights.map((insight) => insight.id);
    expect(ids).toContain("sales-growth");
    expect(ids).toContain("low-take-rate");
    expect(ids).toContain("external-data-quality");
    expect(ids).toContain("businesses-at-risk");
    expect(ids).toContain("valuation");
  });

  it("ordena primero los críticos y de advertencia", () => {
    expect(["critical", "warning"]).toContain(insights[0].severity);
  });
});
