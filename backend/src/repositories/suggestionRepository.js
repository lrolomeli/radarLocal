const SUGGESTION_SELECT = `
  SELECT s.id, s.user_id, s.name, s.contact, s.message, s.created_at,
         u.first_name, u.last_name, u.email, u.phone
  FROM suggestions s
  LEFT JOIN users u ON u.uid = s.user_id
`;

async function createSuggestion(db, { userId = null, name = null, contact = null, message }) {
  const { rows } = await db(
    `INSERT INTO suggestions (user_id, name, contact, message)
     VALUES ($1, $2, $3, $4)
     RETURNING id, created_at`,
    [userId, name, contact, message]
  );
  return rows[0];
}

async function listSuggestions(db, { search } = {}) {
  const values = [];
  let where = "";
  if (search) {
    values.push(`%${String(search).trim()}%`);
    where = `WHERE s.message ILIKE $1
               OR s.name ILIKE $1
               OR s.contact ILIKE $1
               OR u.first_name ILIKE $1
               OR u.last_name ILIKE $1
               OR u.email ILIKE $1
               OR u.phone ILIKE $1`;
  }
  const { rows } = await db(
    `${SUGGESTION_SELECT}
     ${where}
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT 200`,
    values
  );
  return rows.map((row) => {
    const accountName = `${row.first_name || ""} ${row.last_name || ""}`.trim() || null;
    return {
      id: row.id,
      user_id: row.user_id,
      name: row.name || accountName,
      contact: row.contact || row.email || row.phone || null,
      account_email: row.email || null,
      account_phone: row.phone || null,
      message: row.message,
      created_at: row.created_at,
    };
  });
}

export { createSuggestion, listSuggestions };
export default { createSuggestion, listSuggestions };
