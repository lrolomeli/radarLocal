const THREAD_CONTEXT_COLUMNS = `
  t.id, t.thread_type, t.reference_id, t.business_id, t.customer_id,
  t.created_at, t.updated_at,
  b.name AS business_name, b.slug AS business_slug, b.logo AS business_logo,
  cu.first_name AS customer_first_name, cu.last_name AS customer_last_name,
  cu.phone AS customer_phone, cu.email AS customer_email,
  o.order_number, o.status AS order_status, o.fulfillment_channel,
  r.request_number, r.status AS request_status
`;

const THREAD_CONTEXT_JOINS = `
  JOIN businesses b ON b.id = t.business_id
  JOIN users cu ON cu.uid = t.customer_id
  LEFT JOIN orders o ON t.thread_type = 'order' AND o.id = t.reference_id
  LEFT JOIN order_requests r ON t.thread_type = 'order_request' AND r.id = t.reference_id
`;

async function findThreadByReference(db, type, referenceId) {
  const { rows } = await db(
    "SELECT * FROM chat_threads WHERE thread_type = $1 AND reference_id = $2",
    [type, referenceId]
  );
  return rows[0] || null;
}

async function findThreadById(db, id) {
  const { rows } = await db("SELECT * FROM chat_threads WHERE id = $1", [id]);
  return rows[0] || null;
}

async function findThreadContext(db, id) {
  const { rows } = await db(
    `SELECT ${THREAD_CONTEXT_COLUMNS}
     FROM chat_threads t
     ${THREAD_CONTEXT_JOINS}
     WHERE t.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function ensureThread(db, { type, referenceId, businessId, customerId }) {
  const { rows } = await db(
    `INSERT INTO chat_threads (thread_type, reference_id, business_id, customer_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (thread_type, reference_id)
     DO UPDATE SET updated_at = chat_threads.updated_at
     RETURNING *`,
    [type, referenceId, businessId, customerId]
  );
  return rows[0];
}

async function createMessage(
  db,
  { threadId, senderUid = null, senderRole, body, createdAt = null }
) {
  const { rows } = await db(
    `INSERT INTO chat_messages (thread_id, sender_uid, sender_role, body, created_at)
     VALUES ($1, $2, $3, $4, COALESCE($5::timestamp, now()))
     RETURNING *`,
    [threadId, senderUid, senderRole, body, createdAt]
  );
  await db("UPDATE chat_threads SET updated_at = now() WHERE id = $1", [threadId]);
  return rows[0];
}

async function listMessages(db, threadId) {
  const { rows } = await db(
    `SELECT m.id, m.thread_id, m.sender_uid, m.sender_role, m.body, m.created_at,
            u.first_name AS sender_first_name, u.last_name AS sender_last_name
     FROM chat_messages m
     LEFT JOIN users u ON u.uid = m.sender_uid
     WHERE m.thread_id = $1
     ORDER BY m.created_at, m.id`,
    [threadId]
  );
  return rows;
}

async function markRead(db, threadId, userId) {
  const { rows } = await db(
    `INSERT INTO chat_reads (thread_id, user_id, last_read_at)
     VALUES ($1, $2, now())
     ON CONFLICT (thread_id, user_id)
     DO UPDATE SET last_read_at = now()
     RETURNING *`,
    [threadId, userId]
  );
  return rows[0];
}

const inboxFilter = `
  (
    ($2::int IS NOT NULL AND t.business_id = $2)
    OR ($2::int IS NULL AND $3::boolean = true)
    OR ($2::int IS NULL AND $3::boolean = false AND t.customer_id = $1)
  )
`;

async function listInbox(db, { userId, businessId = null, isSuper = false }) {
  const { rows } = await db(
    `SELECT ${THREAD_CONTEXT_COLUMNS},
            lm.body AS last_message_body,
            lm.sender_role AS last_message_sender_role,
            lm.created_at AS last_message_at,
            COALESCE(u.unread_count, 0) AS unread_count
     FROM chat_threads t
     ${THREAD_CONTEXT_JOINS}
     LEFT JOIN LATERAL (
       SELECT body, sender_role, created_at
       FROM chat_messages m
       WHERE m.thread_id = t.id
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT 1
     ) lm ON true
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS unread_count
       FROM chat_messages m
       WHERE m.thread_id = t.id
         AND m.sender_uid IS DISTINCT FROM $1
         AND m.created_at > COALESCE(
           (SELECT cr.last_read_at FROM chat_reads cr
            WHERE cr.thread_id = t.id AND cr.user_id = $1),
           '-infinity'::timestamp
         )
     ) u ON true
     WHERE ${inboxFilter}
       AND lm.body IS NOT NULL
     ORDER BY t.updated_at DESC
     LIMIT 200`,
    [userId, businessId, isSuper]
  );
  return rows;
}

async function unreadMap(db, { userId, businessId = null, isSuper = false }) {
  const { rows } = await db(
    `SELECT t.thread_type, t.reference_id, COUNT(m.id)::int AS unread_count
     FROM chat_threads t
     JOIN chat_messages m ON m.thread_id = t.id
     WHERE ${inboxFilter}
       AND m.sender_uid IS DISTINCT FROM $1
       AND m.created_at > COALESCE(
         (SELECT cr.last_read_at FROM chat_reads cr
          WHERE cr.thread_id = t.id AND cr.user_id = $1),
         '-infinity'::timestamp
       )
     GROUP BY t.thread_type, t.reference_id`,
    [userId, businessId, isSuper]
  );
  return rows;
}

async function seedOrderRequestThread(db, request) {
  const thread = await ensureThread(db, {
    type: "order_request",
    referenceId: request.id,
    businessId: request.business_id,
    customerId: request.user_id,
  });

  const { rows } = await db("SELECT 1 FROM chat_messages WHERE thread_id = $1 LIMIT 1", [
    thread.id,
  ]);
  if (!rows.length) {
    await createMessage(db, {
      threadId: thread.id,
      senderUid: request.user_id,
      senderRole: "customer",
      body: request.message,
      createdAt: request.created_at,
    });
  }
  return thread;
}

export {
  findThreadByReference,
  findThreadById,
  findThreadContext,
  ensureThread,
  createMessage,
  listMessages,
  markRead,
  listInbox,
  unreadMap,
  seedOrderRequestThread,
};
export default {
  findThreadByReference,
  findThreadById,
  findThreadContext,
  ensureThread,
  createMessage,
  listMessages,
  markRead,
  listInbox,
  unreadMap,
  seedOrderRequestThread,
};
