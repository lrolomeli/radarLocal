async function create(db, acceptance) {
  const {
    userId = null,
    document,
    version,
    context,
    subjectType = null,
    subjectId = null,
    ip = null,
    userAgent = null,
  } = acceptance;

  const { rows } = await db(
    `INSERT INTO legal_acceptances
       (user_id, document, version, context, subject_type, subject_id, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [userId, document, version, context, subjectType, subjectId, ip, userAgent]
  );
  return rows[0];
}

async function listBySubject(db, subjectType, subjectId) {
  const { rows } = await db(
    `SELECT * FROM legal_acceptances
     WHERE subject_type = $1 AND subject_id = $2
     ORDER BY accepted_at DESC`,
    [subjectType, subjectId]
  );
  return rows;
}

async function listByUser(db, userId) {
  const { rows } = await db(
    `SELECT * FROM legal_acceptances
     WHERE user_id = $1
     ORDER BY accepted_at DESC`,
    [userId]
  );
  return rows;
}

export { create, listBySubject, listByUser };
export default { create, listBySubject, listByUser };
