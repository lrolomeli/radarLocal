import { ValidationError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";

const round2 = (value) => Math.round(value * 100) / 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const periodOf = (date) => {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

const dueDateFor = (date, graceDays) => {
  const d = new Date(date);
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 59, 999));
  end.setTime(end.getTime() + Math.max(0, Number(graceDays) || 0) * DAY_MS);
  return end;
};

const fulfillerOf = (order) => {
  const type =
    order.fulfiller_type || (order.fulfillment_channel === "aytencargo" ? "driver" : "business");
  const id =
    order.fulfiller_id ||
    (type === "driver" ? order.driver_id : order.business_id ? String(order.business_id) : null);
  return { type, id: id === null || id === undefined ? null : String(id) };
};

async function createChargeOnDelivery(db, order) {
  const amount = Number(order.platform_fee_amount) || 0;
  if (amount <= 0) return null;

  const { type, id } = fulfillerOf(order);
  if (!id) return null;

  const config = await settingsRepo.getPlatformFeeConfig(db);
  const deliveredAt = order.delivered_at ? new Date(order.delivered_at) : new Date();
  const online = order.payment_method === "online";
  const status = online ? "paid" : "pending";
  const paidAt = online ? new Date() : null;

  const { rows } = await db(
    `INSERT INTO platform_fee_charges
       (order_id, fulfiller_type, fulfiller_id, amount, status, period, due_at, paid_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [
      order.id,
      type,
      id,
      amount,
      status,
      periodOf(deliveredAt),
      dueDateFor(deliveredAt, config.graceDays),
      paidAt,
    ]
  );
  return rows[0] || null;
}

async function cancelCharge(q, orderId) {
  if (!orderId) return null;
  const { rows } = await q(
    `UPDATE platform_fee_charges
     SET status = 'cancelled', updated_at = now()
     WHERE order_id = $1 AND status <> 'cancelled'
     RETURNING *`,
    [orderId]
  );
  return rows[0] || null;
}

async function computeLedger(db, { fulfillerType, fulfillerId }) {
  const [chargesResult, paymentsResult] = await Promise.all([
    db(
      `SELECT id, order_id, amount, status, period, due_at, paid_at, created_at
       FROM platform_fee_charges
       WHERE fulfiller_type = $1 AND fulfiller_id = $2
       ORDER BY created_at ASC, id ASC`,
      [fulfillerType, fulfillerId]
    ),
    db(
      `SELECT id, amount, method, reference, note, created_at
       FROM platform_fee_payments
       WHERE fulfiller_type = $1 AND fulfiller_id = $2
       ORDER BY created_at ASC, id ASC`,
      [fulfillerType, fulfillerId]
    ),
  ]);

  const charges = chargesResult.rows || [];
  const payments = paymentsResult.rows || [];
  const paymentsTotal = payments.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const activeCharges = charges.filter((row) => row.status !== "cancelled");
  const chargesTotal = activeCharges.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const balance = round2(chargesTotal - paymentsTotal);

  const now = Date.now();
  let pool = paymentsTotal;
  let overdue = 0;
  const covered = new Map();
  for (const charge of activeCharges) {
    const amount = Number(charge.amount) || 0;
    const applied = Math.min(pool, amount);
    pool = round2(pool - applied);
    const outstanding = round2(amount - applied);
    covered.set(charge.id, { applied, outstanding });
    if (outstanding > 0 && new Date(charge.due_at).getTime() < now) {
      overdue = round2(overdue + outstanding);
    }
  }

  return {
    balance,
    overdue,
    credit: balance < 0 ? round2(Math.abs(balance)) : 0,
    charges: charges.map((charge) => ({
      ...charge,
      amount: Number(charge.amount) || 0,
      applied: covered.get(charge.id)?.applied || 0,
      outstanding: covered.get(charge.id)?.outstanding || 0,
    })),
    payments: payments.map((payment) => ({
      ...payment,
      amount: Number(payment.amount) || 0,
    })),
  };
}

async function getLedger(db, { fulfillerType, fulfillerId }) {
  return computeLedger(db, { fulfillerType, fulfillerId });
}

async function unblock(q, { fulfillerType, fulfillerId }) {
  if (fulfillerType === "driver") {
    await q(
      `UPDATE drivers
       SET commission_blocked = false, commission_blocked_at = NULL
       WHERE user_id = $1 AND commission_blocked = true`,
      [fulfillerId]
    );
  } else {
    await q(
      `UPDATE businesses
       SET commission_blocked = false, commission_blocked_at = NULL
       WHERE id = $1 AND commission_blocked = true`,
      [fulfillerId]
    );
  }
}

async function restoreIfOverdueCleared(q, fulfiller) {
  const ledger = await computeLedger(q, fulfiller);
  if (ledger.overdue > 0) return false;
  await unblock(q, fulfiller);
  return true;
}

async function registerPayment(db, tx, fulfiller, payload, actorUid) {
  const amount = round2(Number(payload.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ValidationError("El pago debe ser mayor a 0", "invalid_payment_amount");
  }

  return tx(async (q) => {
    await q("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [
      `platform_fee:${fulfiller.fulfillerType}:${fulfiller.fulfillerId}`,
    ]);
    const before = await computeLedger(q, fulfiller);
    if (amount > before.balance + 0.001) {
      throw new ValidationError(
        "El pago no puede superar el saldo pendiente",
        "payment_exceeds_balance"
      );
    }
    await q(
      `INSERT INTO platform_fee_payments
         (fulfiller_type, fulfiller_id, amount, method, reference, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        fulfiller.fulfillerType,
        fulfiller.fulfillerId,
        amount,
        String(payload.method || "cash").slice(0, 40),
        payload.reference ? String(payload.reference).slice(0, 120) : null,
        payload.note ? String(payload.note).slice(0, 500) : null,
        actorUid || null,
      ]
    );
    const restored = await restoreIfOverdueCleared(q, fulfiller);
    const ledger = await computeLedger(q, fulfiller);
    return { ...ledger, restored };
  });
}

async function suspendOverdue(db) {
  const config = await settingsRepo.getPlatformFeeConfig(db);
  if (!config.autoSuspend) return 0;

  const { rows } = await db(
    `SELECT fulfiller_type, fulfiller_id
     FROM platform_fee_charges
     WHERE status = 'pending' AND due_at < now()
     GROUP BY fulfiller_type, fulfiller_id`
  );

  let suspended = 0;
  for (const row of rows) {
    const ledger = await computeLedger(db, {
      fulfillerType: row.fulfiller_type,
      fulfillerId: row.fulfiller_id,
    });
    if (ledger.overdue <= 0) continue;

    if (row.fulfiller_type === "driver") {
      const updated = await db(
        `UPDATE drivers
         SET commission_blocked = true, commission_blocked_at = now()
         WHERE user_id = $1 AND commission_blocked = false
         RETURNING user_id`,
        [row.fulfiller_id]
      );
      if (updated.rows?.length) suspended += 1;
    } else {
      const updated = await db(
        `UPDATE businesses
         SET commission_blocked = true, commission_blocked_at = now()
         WHERE id = $1 AND commission_blocked = false
         RETURNING id`,
        [row.fulfiller_id]
      );
      if (updated.rows?.length) suspended += 1;
    }
  }
  return suspended;
}

export {
  createChargeOnDelivery,
  cancelCharge,
  getLedger,
  registerPayment,
  restoreIfOverdueCleared,
  suspendOverdue,
};
export default {
  createChargeOnDelivery,
  cancelCharge,
  getLedger,
  registerPayment,
  restoreIfOverdueCleared,
  suspendOverdue,
};
