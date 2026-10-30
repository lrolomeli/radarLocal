const money = (value) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const pct = (value) => `${Math.round((Number(value) || 0) * 10) / 10}%`;

const change = (current, previous) => {
  const from = Number(previous) || 0;
  const to = Number(current) || 0;
  if (from === 0) return to > 0 ? 100 : 0;
  return ((to - from) / from) * 100;
};

const severityRank = { critical: 0, warning: 1, positive: 2, neutral: 3 };

const buildInsights = ({
  totals,
  previousTotals,
  external,
  lost,
  products,
  demand,
  retention,
  businesses,
  valuation,
}) => {
  const insights = [];
  const salesChange = change(totals.app_sales, previousTotals.app_sales);
  const ordersChange = change(totals.orders, previousTotals.orders);
  const ticketChange = change(totals.avg_ticket, previousTotals.avg_ticket);

  if (previousTotals.app_sales > 0) {
    insights.push({
      id: "sales-growth",
      severity: salesChange < -25 ? "critical" : salesChange < 0 ? "warning" : "positive",
      title: `Las ventas ${salesChange >= 0 ? "crecieron" : "cayeron"} ${pct(Math.abs(salesChange))}`,
      detail: `${money(totals.app_sales)} en el periodo vs ${money(previousTotals.app_sales)} en el anterior. Pedidos: ${ordersChange >= 0 ? "+" : ""}${pct(ordersChange)}.`,
      action: { label: "Ver resumen", to: "/super/inteligencia" },
    });
  }

  if (previousTotals.avg_ticket > 0) {
    insights.push({
      id: "ticket-growth",
      severity: ticketChange < -10 ? "warning" : ticketChange > 10 ? "positive" : "neutral",
      title: `El ticket promedio ${ticketChange >= 0 ? "subió" : "bajó"} ${pct(Math.abs(ticketChange))}`,
      detail: `Ticket actual ${money(totals.avg_ticket)} con ${totals.orders} pedidos entregados.`,
      action: { label: "Ver operación", to: "/super/inteligencia?tab=operations" },
    });
  }

  const totalProductRevenue =
    Number(products[0]?.total_revenue) ||
    products.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
  const top3 = products
    .slice(0, 3)
    .reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
  const concentration = totalProductRevenue ? (top3 / totalProductRevenue) * 100 : 0;
  if (products.length >= 3 && concentration > 50) {
    insights.push({
      id: "product-concentration",
      severity: "warning",
      title: `El ${pct(concentration)} de las ventas se concentra en 3 productos`,
      detail: `Dependes de pocos productos. Diversifica o revisa el catálogo de los negocios con menos rotación.`,
      action: { label: "Ver productos", to: "/super/inteligencia?tab=operations" },
    });
  }

  if (demand.length) {
    const topHour = demand.reduce((best, item) =>
      Number(item.orders) > Number(best.orders) ? item : best
    );
    insights.push({
      id: "peak-demand",
      severity: "neutral",
      title: `La hora pico es ${String(topHour.hour).padStart(2, "0")}:00`,
      detail: `${topHour.orders} pedidos creados en esa hora. Refuerza repartidores y promociones en esa ventana.`,
      action: { label: "Ver demanda", to: "/super/inteligencia?tab=operations" },
    });
  }

  const takeRate = totals.app_sales ? (totals.platform_revenue / totals.app_sales) * 100 : 0;
  if (takeRate < 5) {
    insights.push({
      id: "low-take-rate",
      severity: takeRate === 0 ? "critical" : "warning",
      title: `Tu take rate es ${pct(takeRate)}`,
      detail:
        "En modo driver_risk no se cobra comisión en pedidos Aytencargo. Revisa el modo de comisión o la comisión de negocios si buscas monetizar.",
      action: { label: "Ver ajustes", to: "/super/ajustes" },
    });
  }

  const totalSales = totals.app_sales + external.revenue;
  const externalShare = totalSales ? (external.revenue / totalSales) * 100 : 0;
  if (external.revenue > 0) {
    insights.push({
      id: "external-channel",
      severity: externalShare > 30 ? "positive" : "neutral",
      title: `WhatsApp y otros canales aportan ${pct(externalShare)} de las ventas`,
      detail: `${money(external.revenue)} registrados fuera de la app con margen bruto de ${money(external.gross_margin)}.`,
      action: { label: "Ver ventas externas", to: "/super/ventas-externas" },
    });
  }

  if (external.revenue > 0) {
    const marginPct = (external.gross_margin / external.revenue) * 100;
    if (marginPct < 20) {
      insights.push({
        id: "external-margin",
        severity: marginPct < 0 ? "critical" : "warning",
        title: `El margen de ventas externas es ${pct(marginPct)}`,
        detail: `Costo registrado ${money(external.cost)} sobre ventas de ${money(external.revenue)}. Revisa precios o costos de venta.`,
        action: { label: "Revisar ventas", to: "/super/ventas-externas" },
      });
    }
  }

  if (external.unattributed > 0 || external.missing_cost > 0) {
    const parts = [];
    if (external.unattributed > 0) parts.push(`${external.unattributed} sin negocio`);
    if (external.missing_cost > 0) parts.push(`${external.missing_cost} sin costo`);
    insights.push({
      id: "external-data-quality",
      severity: "warning",
      title: "Hay ventas externas con datos incompletos",
      detail: `Registros con ${parts.join(" y ")}. Completarlos mejora el ROI por negocio y el margen real.`,
      action: { label: "Completar datos", to: "/super/ventas-externas" },
    });
  }

  const repeatRate = retention.customers ? (retention.repeat_customers / retention.customers) * 100 : 0;
  if (retention.customers > 0) {
    insights.push({
      id: "repeat-rate",
      severity: repeatRate >= 50 ? "positive" : repeatRate < 30 ? "warning" : "neutral",
      title: `La recompra es ${pct(repeatRate)}`,
      detail: `${retention.repeat_customers} de ${retention.customers} clientes pidieron más de una vez en el periodo.`,
      action: { label: "Ver retención", to: "/super/inteligencia?tab=growth" },
    });
  }

  const lostTotal = lost.cancelled + lost.unfulfilled;
  const lostRate = totalOrdersBase(lost, totals) ? (lostTotal / totalOrdersBase(lost, totals)) * 100 : 0;
  if (lostTotal > 0 && lostRate > 10) {
    insights.push({
      id: "lost-orders",
      severity: lostRate > 25 ? "critical" : "warning",
      title: `Se pierden ${pct(lostRate)} de los pedidos`,
      detail: `${lost.cancelled} cancelados y ${lost.unfulfilled} no surtidos en el periodo.`,
      action: { label: "Ver operación", to: "/super/inteligencia?tab=operations" },
    });
  }

  const atRisk = businesses.filter(
    (business) =>
      Number(business.app_sales) === 0 ||
      (business.last_sale &&
        Date.now() - new Date(business.last_sale).getTime() > 30 * 24 * 60 * 60 * 1000)
  );
  if (atRisk.length > 0) {
    insights.push({
      id: "businesses-at-risk",
      severity: "warning",
      title: `${atRisk.length} negocios no venden o llevan más de 30 días sin pedidos`,
      detail: `Revisa su catálogo, disponibilidad y campañas para reactivarlos.`,
      action: { label: "Ver negocios", to: "/super/inteligencia?tab=businesses" },
    });
  }

  if (valuation?.range) {
    insights.push({
      id: "valuation",
      severity: "neutral",
      title: `Valor estimado entre ${money(valuation.range.low)} y ${money(valuation.range.high)}`,
      detail: `Basado en ingreso anualizado de ${money(valuation.annualized_revenue)} y GMV anualizado de ${money(valuation.annualized_gmv)}. Es una estimación con supuestos, no una valuación formal.`,
      action: { label: "Ver valor", to: "/super/inteligencia?tab=value" },
    });
  }

  return insights.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
};

const totalOrdersBase = (lost, totals) =>
  Number(lost.cancelled) + Number(lost.unfulfilled) + Number(totals.orders) || 0;

export { buildInsights, change, money, pct };
export default { buildInsights, change, money, pct };
