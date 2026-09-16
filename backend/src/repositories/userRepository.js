async function findByUid(db, uid) {
  const { rows } = await db("SELECT * FROM public.users WHERE uid = $1", [uid]);
  return rows[0] || null;
}

async function findByPhone(db, phone) {
  const { rows } = await db("SELECT * FROM public.users WHERE phone = $1", [phone]);
  return rows[0] || null;
}

async function findByEmail(db, email) {
  const { rows } = await db("SELECT * FROM public.users WHERE email = $1", [email]);
  return rows[0] || null;
}

async function create(db, { uid, email, passwordHash, firstName, lastName, phone }) {
  await db(
    `INSERT INTO public.users
      (uid, first_name, last_name, email, phone, password_hash, phone_verified, email_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [uid, firstName, lastName, email, phone, passwordHash, true, false]
  );
}

async function setEmailVerified(db, uid) {
  await db("UPDATE public.users SET email_verified = true WHERE uid = $1", [uid]);
}

async function updatePassword(db, uid, passwordHash) {
  await db("UPDATE public.users SET password_hash = $1 WHERE uid = $2", [passwordHash, uid]);
}

export { findByUid, findByPhone, findByEmail, create, setEmailVerified, updatePassword };
export default { findByUid, findByPhone, findByEmail, create, setEmailVerified, updatePassword };