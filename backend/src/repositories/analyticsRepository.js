const FINANCIAL_DATE = "COALESCE(o.delivered_at, o.created_at)";
const CREATED_DATE = "o.created_at";
const MEXICO_TZ = "America/Mexico_City";

const addConditions = (
  values,
  { alias = "o", dateExpr = FINANCIAL_DATE, from, to, businessId, status, statuses } = {}
) => {
  const clauses = [];
  if (status) clauses.push(`${alias}.status = '${status}'`);
  if (Array.isArray(statuses) && statuses.length) {
    values.push(statuses);
    clauses.push(`${alias}.status = ANY($${values.length}::text[])`);
  }
  if (businessId) {
    values.push(businessId);
    clauses.push(`${alias}.business_id = $${values.length}`);
  }
  if (from) {
    values.push(from);
    clauses.push(`${dateExpr} >= $${values.length}::date`);
  }
  if (to) {
    values.push(to);
    clauses.push(`${dateExpr} < ($${values.length}::date + interval '1 day')`);
  }
  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
};

const numeric = (value) => Number(value) || 0;

async function getOrderTotals(db, filters = {}) {
  const values = [];
  const where = addConditions(values, { ...filters, status: "delivered" });
  const { rows } = await db(
    `SELECT COUNT(*)::int AS orders,
            COUNT(DISTINCT o.user_id)::int AS customers,
            COALESCE(SUM(o.subtotal), 0)::numeric AS app_sales,
            COALESCE(SUM(o.total), 0)::numeric AS app_collected,
            COALESCE(SUM(o.commission_amount), 0)::numeric AS commission_revenue,
            COALESCE(SUM(o.business_commission_amount), 0)::numeric AS business_revenue,
            COALESCE(SUM(o.discount_amount), 0)::numeric AS subsidies,
            COALESCE(SUM(o.risk_fee_amount), 0)::numeric AS risk_fees,
            COALESCE(AVG(o.subtotal), 0)::numeric AS avg_ticket,
            COALESCE(AVG(EXTRACT(EPOCH FROM (o.delivered_at - o.created_at)) / 60), 0)::numeric
              AS avg_delivery_minutes
     FROM orders o
     ${where}`,
    values
  );
  const row = rows[0] || {};
  return {
    orders: numeric(row.orders),
    customers: numeric(row.customers),
    app_sales: numeric(row.app_sales),
    app_collected: numeric(row.app_collected),
    commission_revenue: numeric(row.commission_revenue),
    business_revenue: numeric(row.business_revenue),
    platform_revenue: numeric(row.commission_revenue) + numeric(row.business_revenue),
    subsidies: numeric(row.subsidies),
    risk_fees: numeric(row.risk_fees),
    avg_ticket: numeric(row.avg_ticket),
    avg_delivery_minutes: numeric(row.avg_delivery_minutes),
  };
}

async function getExternalTotals(db, filters = {}) {
  const values = [];
  const where = addConditions(values, {
    ...filters,
    alias: "es",
    dateExpr: "es.sale_date",
  });
  const { rows } = await db(
    `SELECT COUNT(*)::int AS sales_count,
            COALESCE(SUM(es.amount), 0)::numeric AS revenue,
            COALESCE(SUM(es.cost), 0)::numeric AS cost,
            COALESCE(SUM(es.amount - es.cost), 0)::numeric AS gross_margin,
            COUNT(*) FILTER (WHERE es.business_id IS NULL)::int AS unattributed,
            COUNT(*) FILTER (WHERE es.cost = 0)::int AS missing_cost
     FROM external_sales es
     ${where}`,
    values
  );
  const row = rows[0] || {};
  return {
    sales_count: numeric(row.sales_count),
    revenue: numeric(row.revenue),
    cost: numeric(row.cost),
    gross_margin: numeric(row.gross_margin),
    unattributed: numeric(row.unattributed),
    missing_cost: numeric(row.missing_cost),
  };
}

async function getLostTotals(db, filters = {}) {
  const values = [];
  const where = addConditions(values, {
    ...filters,
    dateExpr: CREATED_DATE,
    statuses: ["cancelled", "unfulfilled"],
  });
  const { rows } = await db(
    `SELECT COUNT(*) FILTER (WHERE o.status = 'cancelled')::int AS cancelled,
            COUNT(*) FILTER (WHERE o.status = 'unfulfilled')::int AS unfulfilled,
            COALESCE(SUM(o.subtotal), 0)::numeric AS lost_sales
     FROM orders o
     ${where}`,
    values
  );
  const row = rows[0] || {};
  return {
    cancelled: numeric(row.cancelled),
    unfulfilled: numeric(row.unfulfilled),
    lost_sales: numeric(row.lost_sales),
  };
}

async function getCreatedTotals(db, filters = {}) {
  const values = [];
  const where = addConditions(values, { ...filters, dateExpr: CREATED_DATE });
  const { rows } = await db(
    `SELECT COUNT(*)::int AS created
     FROM orders o
     ${where}`,
    values
  );
  return { created: numeric(rows[0]?.created) };
}

async function getCollectedBusinessCommission(db, filters = {}) {
  const values = [];
  const clauses = [];
  if (filters.businessId) {
    clauses.push("fulfiller_type = 'business'");
    values.push(String(filters.businessId));
    clauses.push(`fulfiller_id = $${values.length}`);
  }
  if (filters.from) {
    values.push(filters.from);
    clauses.push(`created_at >= $${values.length}::date`);
  }
  if (filters.to) {
    values.push(filters.to);
    clauses.push(`created_at < ($${values.length}::date + interval '1 day')`);
  }
  const where = `WHERE ${clauses.join(" AND ")}`;
  const { rows } = await db(
    `SELECT COALESCE(SUM(amount), 0)::numeric AS collected
     FROM platform_fee_payments
     ${where}`,
    values
  );
  return { collected: numeric(rows[0]?.collected) };
}

async function getSeries(db, filters = {}) {
  const granularity = filters.granularity || "day";
  const values = [granularity];
  const appWhere = addConditions(values, { ...filters, status: "delivered" });
  const externalWhere = addConditions(values, {
    ...filters,
    alias: "es",
    dateExpr: "es.sale_date",
  });
  const { rows } = await db(
    `WITH app AS (
       SELECT date_trunc($1, (${FINANCIAL_DATE} AT TIME ZONE '${MEXICO_TZ}'))::date AS bucket,
              COUNT(*)::int AS orders,
              COALESCE(SUM(o.subtotal), 0)::numeric AS app_sales,
              COALESCE(SUM(o.total), 0)::numeric AS app_collected,
              COALESCE(SUM(o.commission_amount + o.business_commission_amount), 0)::numeric
                AS platform_revenue
       FROM orders o
       ${appWhere}
       GROUP BY 1
     ),
     ext AS (
       SELECT date_trunc($1, es.sale_date)::date AS bucket,
              COUNT(*)::int AS external_count,
              COALESCE(SUM(es.amount), 0)::numeric AS external_revenue,
              COALESCE(SUM(es.cost), 0)::numeric AS external_cost
       FROM external_sales es
       ${externalWhere}
       GROUP BY 1
     )
     SELECT COALESCE(a.bucket, e.bucket) AS bucket,
            COALESCE(a.orders, 0)::int AS orders,
            COALESCE(a.app_sales, 0)::numeric AS app_sales,
            COALESCE(a.app_collected, 0)::numeric AS app_collected,
            COALESCE(a.platform_revenue, 0)::numeric AS platform_revenue,
            COALESCE(e.external_count, 0)::int AS external_count,
            COALESCE(e.external_revenue, 0)::numeric AS external_revenue,
            COALESCE(e.external_cost, 0)::numeric AS external_cost
     FROM app a
     FULL OUTER JOIN ext e ON a.bucket = e.bucket
     ORDER BY 1`,
    values
  );
  return rows;
}

async function getTopProducts(db, filters = {}, limit = 10) {
  const values = [];
  const where = addConditions(values, { ...filters, status: "delivered" });
  values.push(limit);
  const { rows } = await db(
    `SELECT op.product_id,
            op.name,
            COALESCE(SUM(op.quantity), 0)::numeric AS units,
            COALESCE(SUM(op.subtotal), 0)::numeric AS revenue,
            COALESCE(SUM(SUM(op.subtotal)) OVER (), 0)::numeric AS total_revenue,
            COUNT(DISTINCT o.id)::int AS orders
     FROM order_products op
     JOIN orders o ON o.id = op.order_id
     ${where}
     GROUP BY op.product_id, op.name
     ORDER BY revenue DESC, units DESC
     LIMIT $${values.length}`,
    values
  );
  return rows;
}

async function getUnsoldProducts(db, filters = {}, limit = 30) {
  const values = [];
  const where = addConditions(values, {
    ...filters,
    alias: "o2",
    dateExpr: "COALESCE(o2.delivered_at, o2.created_at)",
    status: "delivered",
  });
  values.push(limit);
  const { rows } = await db(
    `SELECT p.id, p.name, b.name AS business_name
     FROM products p
     JOIN businesses b ON b.id = p.business_id
     WHERE p.available = true
       AND NOT EXISTS (
         SELECT 1
         FROM order_products op
         JOIN orders o2 ON o2.id = op.order_id
         ${where ? `${where} AND` : "WHERE"} op.product_id = p.id
       )
     ORDER BY b.name, p.name
     LIMIT $${values.length}`,
    values
  );
  return rows;
}

async function getDemand(db, filters = {}) {
  const values = [];
  const where = addConditions(values, { ...filters, dateExpr: CREATED_DATE });
  const { rows } = await db(
    `SELECT EXTRACT(DOW FROM (o.created_at AT TIME ZONE '${MEXICO_TZ}'))::int AS dow,
            EXTRACT(HOUR FROM (o.created_at AT TIME ZONE '${MEXICO_TZ}'))::int AS hour,
            COUNT(*)::int AS orders,
            COALESCE(SUM(o.subtotal), 0)::numeric AS sales
     FROM orders o
     ${where}
     GROUP BY 1, 2
     ORDER BY 1, 2`,
    values
  );
  return rows;
}

async function getZones(db, filters = {}, limit = 10) {
  const values = [];
  const where = addConditions(values, { ...filters, status: "delivered" });
  values.push(limit);
  const { rows } = await db(
    `SELECT COALESCE(NULLIF(a.colonia, ''), NULLIF(a.city, ''), 'Sin zona') AS zone,
            COUNT(*)::int AS orders,
            COALESCE(SUM(o.subtotal), 0)::numeric AS sales
     FROM orders o
     LEFT JOIN addresses a ON a.id = o.address_id
     ${where}
     GROUP BY 1
     ORDER BY sales DESC
     LIMIT $${values.length}`,
    values
  );
  return rows;
}

async function getLostReasons(db, filters = {}, limit = 10) {
  const values = [];
  const where = addConditions(values, {
    ...filters,
    dateExpr: CREATED_DATE,
    statuses: ["cancelled", "unfulfilled"],
  });
  values.push(limit);
  const { rows } = await db(
    `SELECT COALESCE(NULLIF(o.unfulfilled_reason, ''), 'Sin motivo') AS reason,
            COUNT(*)::int AS total
     FROM orders o
     ${where}
     GROUP BY 1
     ORDER BY total DESC
     LIMIT $${values.length}`,
    values
  );
  return rows;
}

async function getRetention(db, filters = {}) {
  const values = [];
  const where = addConditions(values, { ...filters, status: "delivered" });
  const from = filters.from || "1900-01-01";
  values.push(from);
  const fromParam = values.length;
  const { rows } = await db(
    `WITH period_customers AS (
       SELECT o.user_id,
              COUNT(*)::int AS orders,
              COALESCE(SUM(o.subtotal), 0)::numeric AS sales
       FROM orders o
       ${where}
       GROUP BY o.user_id
     )
     SELECT COUNT(*)::int AS customers,
            COUNT(*) FILTER (WHERE orders >= 2)::int AS repeat_customers,
            COUNT(*) FILTER (
              WHERE NOT EXISTS (
                SELECT 1
                FROM orders prev
                WHERE prev.user_id = period_customers.user_id
                  AND prev.status = 'delivered'
                  AND COALESCE(prev.delivered_at, prev.created_at) < $${fromParam}::date
              )
            )::int AS new_customers,
            COALESCE(SUM(orders), 0)::int AS total_orders,
            COALESCE(SUM(sales), 0)::numeric AS total_sales
     FROM period_customers`,
    values
  );
  const row = rows[0] || {};
  const customers = numeric(row.customers);
  const totalOrders = numeric(row.total_orders);
  return {
    customers,
    repeat_customers: numeric(row.repeat_customers),
    new_customers: numeric(row.new_customers),
    returning_customers: Math.max(customers - numeric(row.new_customers), 0),
    total_orders: totalOrders,
    total_sales: numeric(row.total_sales),
    orders_per_customer: customers ? totalOrders / customers : 0,
  };
}

async function getCohorts(db) {
  const { rows } = await db(
    `WITH cohorts AS (
       SELECT o.user_id,
              date_trunc('month', MIN(COALESCE(o.delivered_at, o.created_at) AT TIME ZONE '${MEXICO_TZ}'))::date
                AS cohort_month
       FROM orders o
       WHERE o.status = 'delivered'
       GROUP BY o.user_id
     ),
     activity AS (
       SELECT c.cohort_month,
              date_trunc('month', (COALESCE(o.delivered_at, o.created_at) AT TIME ZONE '${MEXICO_TZ}'))::date
                AS activity_month,
              COUNT(DISTINCT o.user_id)::int AS customers
       FROM cohorts c
       JOIN orders o ON o.user_id = c.user_id AND o.status = 'delivered'
       WHERE c.cohort_month >= date_trunc('month', now() - interval '12 months')
       GROUP BY 1, 2
     ),
     sizes AS (
       SELECT cohort_month, COUNT(*)::int AS size
       FROM cohorts
       GROUP BY 1
     )
     SELECT a.cohort_month,
            s.size,
            a.activity_month,
            a.customers,
            ROUND(100.0 * a.customers / NULLIF(s.size, 0), 1) AS pct
     FROM activity a
     JOIN sizes s USING (cohort_month)
     ORDER BY a.cohort_month DESC, a.activity_month`
  );
  return rows;
}

async function getBusinessSales(db, filters = {}) {
  const values = [];
  const joinClauses = ["o.business_id = b.id", "o.status = 'delivered'"];
  if (filters.from) {
    values.push(filters.from);
    joinClauses.push(`COALESCE(o.delivered_at, o.created_at) >= $${values.length}::date`);
  }
  if (filters.to) {
    values.push(filters.to);
    joinClauses.push(`COALESCE(o.delivered_at, o.created_at) < ($${values.length}::date + interval '1 day')`);
  }
  let where = "";
  if (filters.businessId) {
    values.push(filters.businessId);
    where = `WHERE b.id = $${values.length}`;
  }
  const { rows } = await db(
    `SELECT b.id,
            b.name,
            b.slug,
            COUNT(o.id)::int AS orders,
            COALESCE(SUM(o.subtotal), 0)::numeric AS app_sales,
            COALESCE(AVG(o.subtotal), 0)::numeric AS avg_ticket,
            COALESCE(SUM(o.commission_amount + o.business_commission_amount), 0)::numeric
              AS platform_revenue,
            COALESCE(SUM(o.business_commission_amount), 0)::numeric AS business_fees,
            COALESCE(SUM(o.discount_amount), 0)::numeric AS subsidies,
            MAX(COALESCE(o.delivered_at, o.created_at)) AS last_sale
     FROM businesses b
     LEFT JOIN orders o ON ${joinClauses.join(" AND ")}
     ${where}
     GROUP BY b.id
     ORDER BY app_sales DESC, b.name`,
    values
  );
  return rows;
}

async function getExternalByBusiness(db, filters = {}) {
  const values = [];
  const where = addConditions(values, {
    ...filters,
    alias: "es",
    dateExpr: "es.sale_date",
  });
  const connector = where ? `${where} AND es.business_id IS NOT NULL` : "WHERE es.business_id IS NOT NULL";
  const { rows } = await db(
    `SELECT es.business_id,
            COUNT(*)::int AS sales_count,
            COALESCE(SUM(es.amount), 0)::numeric AS revenue,
            COALESCE(SUM(es.cost), 0)::numeric AS cost,
            COALESCE(SUM(es.amount - es.cost), 0)::numeric AS gross_margin
     FROM external_sales es
     ${connector}
     GROUP BY es.business_id`,
    values
  );
  return rows;
}

export {
  getOrderTotals,
  getExternalTotals,
  getLostTotals,
  getCreatedTotals,
  getCollectedBusinessCommission,
  getSeries,
  getTopProducts,
  getUnsoldProducts,
  getDemand,
  getZones,
  getLostReasons,
  getRetention,
  getCohorts,
  getBusinessSales,
  getExternalByBusiness,
};

export default {
  getOrderTotals,
  getExternalTotals,
  getLostTotals,
  getCreatedTotals,
  getCollectedBusinessCommission,
  getSeries,
  getTopProducts,
  getUnsoldProducts,
  getDemand,
  getZones,
  getLostReasons,
  getRetention,
  getCohorts,
  getBusinessSales,
  getExternalByBusiness,
};
