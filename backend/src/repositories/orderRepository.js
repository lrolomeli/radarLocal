const ORDER_SELECT = `
  SELECT o.*,
         b.slug AS business_slug, b.name AS business_name, b.logo AS business_logo,
         b.address AS business_address,
         d.first_name AS driver_first_name, d.last_name AS driver_last_name, d.phone AS driver_phone,
         ucust.reputation_points AS client_reputation_points,
         ucust.first_name AS client_first_name, ucust.last_name AS client_last_name,
         ucust.phone AS client_phone, ucust.email AS client_email,
         d.email AS driver_email,
         dr.active AS driver_active, dr.is_available AS driver_available,
         dr.level AS driver_level,
         dr.rating_average AS driver_rating_average,
         dr.rating_count AS driver_rating_count,
         drr.rating AS order_driver_rating,
         drr.comment AS order_driver_rating_comment,
         a.label AS address_label, a.street, a.ext_num, a.int_num, a.colonia, a.city, a.zip, a.notes,
         a.latitude, a.longitude,
         COALESCE(
           json_agg(
             json_build_object(
               'product_id', op.product_id,
               'name', op.name,
               'unit_key', op.unit_key,
               'quantity', op.quantity,
                 'price', op.price,
                'subtotal', op.subtotal,
                'note', op.note,
                'variant_label', op.variant_label,
                'stock_tracked', op.stock_tracked,
                'image', p.image
              ) ORDER BY op.ctid
           ) FILTER (WHERE op.order_id IS NOT NULL),
           '[]'
         ) AS items
  FROM orders o
  LEFT JOIN order_products op ON op.order_id = o.id
  LEFT JOIN products p ON p.id = op.product_id
  LEFT JOIN businesses b ON b.id = o.business_id
  LEFT JOIN users d ON d.uid = o.driver_id
  LEFT JOIN drivers dr ON dr.user_id = o.driver_id
  LEFT JOIN users ucust ON ucust.uid = o.user_id
  LEFT JOIN driver_ratings drr ON drr.order_id = o.id
  LEFT JOIN addresses a ON a.id = o.address_id
`;

const ORDER_GROUP = "GROUP BY o.id, b.id, d.uid, dr.user_id, drr.id, ucust.uid, a.id";

const SUPER_FROM = `
  FROM orders o
  LEFT JOIN businesses b ON b.id = o.business_id
  LEFT JOIN users ucust ON ucust.uid = o.user_id
  LEFT JOIN users d ON d.uid = o.driver_id
`;

const SUPER_SUMMARY_SELECT = `
  SELECT o.id, o.order_number, o.status, o.created_at, o.items_count, o.total, o.payment_method,
         o.fulfillment_channel,
         b.id AS business_id, b.name AS business_name, b.slug AS business_slug,
         ucust.first_name AS client_first_name, ucust.last_name AS client_last_name,
         ucust.phone AS client_phone, ucust.email AS client_email,
         d.first_name AS driver_first_name, d.last_name AS driver_last_name
  ${SUPER_FROM}
`;

async function createOrder(q, data) {
  const { rows } = await q(
     `INSERT INTO orders
       (order_number, user_id, business_id, status, address_id, items_count,
        subtotal, delivery_fee, delivery_fee_estimated, service_amount, total,
        commission_amount, commission_rate, commission_mode, risk_fee_rate, risk_fee_amount,
        platform_fee_rate, platform_fee_amount, fulfiller_type, fulfiller_id,
        business_commission_rate, business_commission_amount, driver_wait_bonus_points,
        fulfillment_channel, reputation_amount, pricing_mode,
        discount_amount, discount_kind, coupon_redemption_id,
        requested_driver_id, driver_offer_expires_at, auto_assign,
        payment_method, delivery_code)
     VALUES
       ('AYT-' || lpad(nextval('order_number_seq')::text, 6, '0'), $1, $2, 'pending', $3, $4,
        $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
        $31, lpad((floor(random() * 1000000))::int::text, 6, '0'))
     RETURNING *`,
    [
      data.user_id,
      data.business_id,
      data.address_id,
      data.items_count,
      data.subtotal,
      data.delivery_fee,
      data.delivery_fee_estimated === true,
      data.service_amount ?? data.delivery_fee ?? 0,
      data.total,
      data.commission_amount || 0,
      data.commission_rate ?? null,
      data.commission_mode || "driver_risk",
      data.risk_fee_rate ?? null,
      data.risk_fee_amount || 0,
      data.platform_fee_rate ?? null,
      data.platform_fee_amount || 0,
      data.fulfiller_type || null,
      data.fulfiller_id || null,
      data.business_commission_rate ?? null,
      data.business_commission_amount || 0,
      data.driver_wait_bonus_points || 0,
      data.fulfillment_channel || "aytencargo",
      data.reputation_amount ?? data.subtotal ?? 0,
      data.pricing_mode || "order_service",
      data.discount_amount || 0,
      data.discount_kind || null,
      data.coupon_redemption_id || null,
      data.requested_driver_id || null,
      data.driver_offer_expires_at || null,
      data.auto_assign === true,
      data.payment_method || "cash",
    ]
  );
  return rows[0];
}

async function insertItems(q, orderId, items) {
  const values = [];
  const placeholders = items.map((item, index) => {
    const base = index * 9;
    values.push(
      orderId,
      item.product_id,
      item.name,
      item.unit_key,
      item.quantity,
      item.price,
      item.note ?? null,
      item.variant_label ?? null,
      Boolean(item.stock_tracked)
    );
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, round($${base + 5}::numeric * $${base + 6}::numeric, 2), $${base + 7}, $${base + 8}, $${base + 9})`;
  });
  const { rows } = await q(
    `INSERT INTO order_products (order_id, product_id, name, unit_key, quantity, price, subtotal, note, variant_label, stock_tracked)
     VALUES ${placeholders.join(", ")}
     RETURNING *`,
    values
  );
  return rows;
}

async function deleteItems(q, orderId) {
  await q("DELETE FROM order_products WHERE order_id = $1", [orderId]);
}

async function findById(db, id) {
  const { rows } = await db(`${ORDER_SELECT} WHERE o.id = $1 ${ORDER_GROUP}`, [id]);
  return rows[0] || null;
}

async function findByUser(db, userId) {
  const { rows } = await db(
    `${ORDER_SELECT} WHERE o.user_id = $1 ${ORDER_GROUP} ORDER BY o.created_at DESC`,
    [userId]
  );
  return rows;
}

async function sumActiveReputation(q, userId, { statuses, excludeOrderId = null } = {}) {
  const { rows } = await q(
    `SELECT COALESCE(SUM(COALESCE(reputation_amount, subtotal)), 0) AS outstanding
     FROM orders
     WHERE user_id = $1
       AND status = ANY($2::text[])
       AND ($3::int IS NULL OR id <> $3)`,
    [userId, statuses, excludeOrderId]
  );
  return Number(rows[0]?.outstanding) || 0;
}

async function countDeliveredByUser(q, userId) {
  const { rows } = await q(
    "SELECT COUNT(*)::int AS total FROM orders WHERE user_id = $1 AND status = 'delivered'",
    [userId]
  );
  return Number(rows[0]?.total) || 0;
}

async function findAll(db, { status, statuses, businessId, fulfillmentChannel } = {}) {
  const clauses = [];
  const values = [];
  let i = 1;
  if (Array.isArray(statuses) && statuses.length) {
    clauses.push(`o.status = ANY($${i++}::text[])`);
    values.push(statuses);
  } else if (status) {
    clauses.push(`o.status = $${i++}`);
    values.push(status);
  }
  if (businessId) {
    clauses.push(`o.business_id = $${i++}`);
    values.push(businessId);
  }
  if (fulfillmentChannel) {
    clauses.push(`o.fulfillment_channel = $${i++}`);
    values.push(fulfillmentChannel);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await db(`${ORDER_SELECT} ${where} ${ORDER_GROUP} ORDER BY o.created_at DESC`, values);
  return rows;
}

function superFilters({ status, statuses, businessId, driverId, q, from, to } = {}) {
  const clauses = [];
  const values = [];
  let i = 1;
  if (Array.isArray(statuses) && statuses.length) {
    clauses.push(`o.status = ANY($${i++}::text[])`);
    values.push(statuses);
  } else if (status) {
    clauses.push(`o.status = $${i++}`);
    values.push(status);
  }
  if (businessId) {
    clauses.push(`o.business_id = $${i++}`);
    values.push(businessId);
  }
  if (driverId) {
    clauses.push(`o.driver_id = $${i++}`);
    values.push(driverId);
  }
  if (from) {
    clauses.push(`o.created_at >= $${i++}::date`);
    values.push(from);
  }
  if (to) {
    clauses.push(`o.created_at < ($${i++}::date + interval '1 day')`);
    values.push(to);
  }
  if (q) {
    clauses.push(`(
      o.order_number ILIKE $${i}
      OR (COALESCE(ucust.first_name, '') || ' ' || COALESCE(ucust.last_name, '')) ILIKE $${i}
      OR COALESCE(ucust.phone, '') ILIKE $${i}
      OR COALESCE(ucust.email, '') ILIKE $${i}
      OR COALESCE(b.name, '') ILIKE $${i}
      OR (COALESCE(d.first_name, '') || ' ' || COALESCE(d.last_name, '')) ILIKE $${i}
    )`);
    values.push(`%${q}%`);
    i += 1;
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", values };
}

async function findForSuper(db, filters = {}) {
  const { where, values } = superFilters(filters);
  const limit = Math.min(Math.max(Number(filters.limit) || 20, 1), 100);
  const offset = Math.max(Number(filters.offset) || 0, 0);
  const { rows } = await db(
    `${SUPER_SUMMARY_SELECT} ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, offset]
  );
  return rows;
}

async function countForSuper(db, filters = {}) {
  const { where, values } = superFilters(filters);
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total ${SUPER_FROM} ${where}`,
    values
  );
  return Number(rows[0]?.total) || 0;
}

async function countForBusiness(db, businessId, { status, fulfillmentChannel, fulfillmentChannels } = {}) {
  const clauses = ["business_id = $1"];
  const values = [businessId];
  let i = 2;
  if (status) {
    clauses.push(`status = $${i++}`);
    values.push(status);
  }
  if (Array.isArray(fulfillmentChannels) && fulfillmentChannels.length) {
    clauses.push(`fulfillment_channel = ANY($${i++}::text[])`);
    values.push(fulfillmentChannels);
  } else if (fulfillmentChannel) {
    clauses.push(`fulfillment_channel = $${i++}`);
    values.push(fulfillmentChannel);
  }
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total FROM orders WHERE ${clauses.join(" AND ")}`,
    values
  );
  return Number(rows[0]?.total) || 0;
}

const STATUS_FIELDS = {
  status: "status",
  driver_id: "driver_id",
  requested_driver_id: "requested_driver_id",
  driver_offer_expires_at: "driver_offer_expires_at",
  auto_assign: "auto_assign",
  driver_wait_bonus_points: "driver_wait_bonus_points",
  unfulfilled_reason: "unfulfilled_reason",
  accepted_at: "accepted_at",
  at_store_at: "at_store_at",
  on_the_way_at: "on_the_way_at",
  arrived_at: "arrived_at",
  delivered_at: "delivered_at",
};

async function updateStatus(q, id, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const [key, column] of Object.entries(STATUS_FIELDS)) {
    if (fields[key] !== undefined) {
      setClauses.push(`${column} = $${i++}`);
      values.push(fields[key]);
    }
  }
  setClauses.push("updated_at = now()");
  values.push(id);
  const { rows } = await q(
    `UPDATE orders SET ${setClauses.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function setDriverPoints(q, id, { points, finalized }) {
  const { rows } = await q(
    `UPDATE orders
     SET driver_points_awarded = $1, driver_points_finalized = $2, updated_at = now()
     WHERE id = $3
     RETURNING driver_points_awarded, driver_points_finalized`,
    [points, finalized === true, id]
  );
  return rows[0] || null;
}

async function updateTotals(
  q,
  id,
  { items_count, subtotal, delivery_fee, delivery_fee_estimated, service_amount, total, commission_amount, commission_rate, commission_mode, risk_fee_rate, risk_fee_amount, platform_fee_rate, platform_fee_amount, fulfiller_type, fulfiller_id, business_commission_rate, business_commission_amount, driver_wait_bonus_points, reputation_amount, pricing_mode, address_id, discount_amount, discount_kind, coupon_redemption_id }
) {
  const setClauses = [
    "items_count = $1",
    "subtotal = $2",
    "delivery_fee = $3",
    "total = $4",
    "commission_amount = $5",
    "reputation_amount = $6",
    "pricing_mode = $7",
    "discount_amount = $8",
    "discount_kind = $9",
    "coupon_redemption_id = $10",
    "commission_rate = $11",
    "commission_mode = $12",
    "risk_fee_rate = $13",
    "risk_fee_amount = $14",
    "business_commission_rate = $15",
    "business_commission_amount = $16",
    "delivery_fee_estimated = $17",
    "driver_wait_bonus_points = $18",
    "service_amount = $19",
    "platform_fee_rate = $20",
    "platform_fee_amount = $21",
    "fulfiller_type = $22",
    "fulfiller_id = $23",
    "updated_at = now()",
  ];
  const values = [
    items_count,
    subtotal,
    delivery_fee,
    total,
    commission_amount || 0,
    reputation_amount ?? subtotal ?? 0,
    pricing_mode || "order_service",
    discount_amount || 0,
    discount_kind || null,
    coupon_redemption_id || null,
    commission_rate ?? null,
    commission_mode || "driver_risk",
    risk_fee_rate ?? null,
    risk_fee_amount || 0,
    business_commission_rate ?? null,
    business_commission_amount || 0,
    delivery_fee_estimated === true,
    driver_wait_bonus_points || 0,
    service_amount ?? delivery_fee ?? 0,
    platform_fee_rate ?? null,
    platform_fee_amount || 0,
    fulfiller_type || null,
    fulfiller_id || null,
  ];
  if (address_id !== undefined) {
    setClauses.push(`address_id = $${values.length + 1}`);
    values.push(address_id);
  }
  values.push(id);
  const { rows } = await q(
    `UPDATE orders SET ${setClauses.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return rows[0] || null;
}

export {
  createOrder,
  insertItems,
  deleteItems,
  findById,
  findByUser,
  sumActiveReputation,
  countDeliveredByUser,
  findAll,
  findForSuper,
  countForSuper,
  countForBusiness,
  updateStatus,
  updateTotals,
  setDriverPoints,
};
export default {
  createOrder,
  insertItems,
  deleteItems,
  findById,
  findByUser,
  sumActiveReputation,
  countDeliveredByUser,
  findAll,
  findForSuper,
  countForSuper,
  countForBusiness,
  updateStatus,
  updateTotals,
  setDriverPoints,
};
