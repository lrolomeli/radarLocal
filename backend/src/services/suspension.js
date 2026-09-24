import { ForbiddenError } from "../errors/AppError.js";

const isSuspended = (user) =>
  Boolean(
    user?.suspended &&
      (user.suspended_permanent ||
        (user.suspended_until && new Date(user.suspended_until) > new Date()))
  );

async function lockAndAssertNotSuspended(q, uid) {
  const { rows } = await q(
    "SELECT suspended, suspension_reason, suspended_until, suspended_permanent FROM users WHERE uid = $1 FOR UPDATE",
    [uid]
  );
  const user = rows[0];
  if (isSuspended(user)) {
    throw new ForbiddenError(
      user.suspension_reason || "Tu cuenta ha sido suspendida",
      "suspended"
    );
  }
  return user;
}

export { isSuspended, lockAndAssertNotSuspended };
export default { isSuspended, lockAndAssertNotSuspended };
