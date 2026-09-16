async function createOrder(q, data) {
  const { rows } = await q(
    `INSERT INTO orders
       (order_number, user_id, business_id, status, address_id, items_count,
        subtotal, delivery_fee, total, payment_method)
     VALUES
       ('AYT-' || lpad(nextval('order_number_seq')::text, 6, '0'), $1, $2, 'pending', $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.user_id,
      data.business_id,
      data.address_id,
      data.items_count,
      data.subtotal,
      data.delivery_fee,
      data.total,
      data.payment_method || "cash",
    ]
  );
  return rows[0];
}

async function insertItems(q, orderId, items) {
  const values = [];
  const placeholders = items.map((item, index) => {
    const base = index * 7;
    values.push(
      orderId,
      item.product_id,
      item.name,
      item.unit_key,
      item.quantity,
      item.price,
      item.note ?? null
    );
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, round($${base + 5}::numeric * $${base + 6}::numeric, 2), $${base + 7})`;
  });
  const { rows } = await q(
    `INSERT INTO order_products (order_id, product_id, name, unit_key, quantity, price, subtotal, note)
     VALUES ${placeholders.join(", ")}
     RETURNING *`,
    values
  );
  return rows;
}

async function findById(db, id) {
  const { rows } = await db("SELECT * FROM orders WHERE id = $1", [id]);
  return rows[0] || null;
}

async function findItems(db, orderId) {
  const { rows } = await db(
    "SELECT * FROM order_products WHERE order_id = $1 ORDER BY ctid",
    [orderId]
  );
  return rows;
}

async function findByUser(db, userId) {
  const { rows } = await db(
    `SELECT o.*, b.slug AS business_slug, b.name AS business_name, b.logo AS business_logo
     FROM orders o
     LEFT JOIN businesses b ON b.id = o.business_id
     WHERE o.user_id = $1
     ORDER BY o.created_at DESC`,
    [userId]
  );
  return rows;
}

export { createOrder, insertItems, findById, findItems, findByUser };
export default { createOrder, insertItems, findById, findItems, findByUser };
