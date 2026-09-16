async function findByToken(db, token) {
  const { rows } = await db(
    "SELECT phone, verified, expires_at FROM public.phone_verifications WHERE token = $1",
    [token]
  );
  return rows[0] || null;
}

async function create(db, { phone, code, token, expiresAt }) {
  await db(
    "INSERT INTO public.phone_verifications (phone, code, token, expires_at, verified) VALUES ($1, $2, $3, $4, false)",
    [phone, code, token, expiresAt || new Date(Date.now() + 10 * 60 * 1000)]
  );
}

async function markVerifiedById(db, id) {
  await db("UPDATE public.phone_verifications SET verified = true WHERE id = $1", [id]);
}

async function getRecentCount(db, phone, intervalHours = 24) {
  const { rows } = await db(
    `SELECT COUNT(*) AS count FROM public.phone_verifications
     WHERE phone = $1 AND created_at > NOW() - ($2 || ' hours')::interval`,
    [phone, intervalHours]
  );
  return parseInt(rows[0].count, 10);
}

export { findByToken, create, markVerifiedById, getRecentCount };
export default { findByToken, create, markVerifiedById, getRecentCount };