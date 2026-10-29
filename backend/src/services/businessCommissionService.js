import { computeBusinessCommission } from "../../helpers/pricing.js";
import { ValidationError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";

const round2 = (value) => Math.round(value * 100) / 100;
const DAY_MS = 24 * 60 * 60 * 1000;

async function createCharge(q, { businessId, orderId, subtotal, rate, graceDays }) {
  const amount = computeBusinessCommission(subtotal, rate);
  if (!amount || amount <= 0) return null;
  const dueAt = new Date(Date.now() + Math.max(0, Number(graceDays) || 0) * DAY_MS);
  const { rows } = await q(
    `INSERT INTO business_commission_charges (business_id, order_id, amount, due_at)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [businessId, orderId, amount, dueAt]
  );
  return rows[0] || null;
}

async function updateCharge(q, { orderId, subtotal, rate, graceDays }) {
  const amount = computeBusinessCommission(subtotal, rate);
  if (!amount || amount <= 0) {
    return cancelCharge(q, orderId);
  }
  const dueAt = new Date(Date.now() + Math.max(0, Number(graceDays) || 0) * DAY_MS);
  const { rows } = await q(
    `UPDATE business_commission_charges
     SET amount = $2, due_at = $3, updated_at = now()
     WHERE order_id = $1 AND status = 'pending'
     RETURNING *`,
    [orderId, amount, dueAt]
  );
  return rows[0] || null;
}

async function cancelCharge(q, orderId) {
  if (!orderId) return null;
  const { rows } = await q(
    `UPDATE business_commission_charges
     SET status = 'cancelled', updated_at = now()
     WHERE order_id = $1 AND status <> 'cancelled'
     RETURNING *`,
    [orderId]
  );
  return rows[0] || null;
}

async function computeLedger(q, businessId) {
  const [chargesResult, paymentsResult] = await Promise.all([
    q(
      `SELECT id, order_id, amount, status, due_at, created_at
       FROM business_commission_charges
       WHERE business_id = $1
       ORDER BY created_at ASC, id ASC`,
      [businessId]
    ),
    q(
      `SELECT id, amount, method, reference, note, created_at
       FROM business_commission_payments
       WHERE business_id = $1
       ORDER BY created_at ASC, id ASC`,
      [businessId]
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

async function getLedger(db, businessId) {
  return computeLedger(db, businessId);
}

async function restoreIfOverdueCleared(q, businessId) {
  const { rows } = await q(
    "SELECT self_fulfillment_status, fulfillment_suspended_reason FROM businesses WHERE id = $1",
    [businessId]
  );
  const business = rows[0];
  if (
    !business ||
    business.self_fulfillment_status !== "suspended" ||
    business.fulfillment_suspended_reason !== "commission_overdue"
  ) {
    return false;
  }
  const ledger = await computeLedger(q, businessId);
  if (ledger.overdue > 0) return false;
  await q(
    `UPDATE businesses
     SET self_fulfillment_status = 'approved',
         fulfillment_suspended_reason = NULL,
         fulfillment_suspended_at = NULL
     WHERE id = $1`,
    [businessId]
  );
  return true;
}

async function registerPayment(db, tx, businessId, payload, actorUid) {
  const amount = round2(Number(payload.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ValidationError("El pago debe ser mayor a 0", "invalid_payment_amount");
  }
  return tx(async (q) => {
    await q("SELECT id FROM businesses WHERE id = $1 FOR UPDATE", [businessId]);
    const before = await computeLedger(q, businessId);
    if (amount > before.balance + 0.001) {
      throw new ValidationError(
        "El pago no puede superar el saldo pendiente",
        "payment_exceeds_balance"
      );
    }
    await q(
      `INSERT INTO business_commission_payments
         (business_id, amount, method, reference, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        businessId,
        amount,
        String(payload.method || "cash").slice(0, 40),
        payload.reference ? String(payload.reference).slice(0, 120) : null,
        payload.note ? String(payload.note).slice(0, 500) : null,
        actorUid || null,
      ]
    );
    const restored = await restoreIfOverdueCleared(q, businessId);
    const ledger = await computeLedger(q, businessId);
    return { ...ledger, restored };
  });
}

async function suspendOverdueBusinesses(db) {
  const config = await settingsRepo.getBusinessCommissionConfig(db);
  if (!config.autoSuspend) return 0;
  const { rows } = await db(
    `SELECT id FROM businesses
     WHERE self_fulfillment_status = 'approved'
       AND (direct_sales_enabled = true OR pickup_enabled = true)`
  );
  let suspended = 0;
  for (const row of rows) {
    const ledger = await computeLedger(db, row.id);
    if (ledger.overdue <= 0) continue;
    const updated = await db(
      `UPDATE businesses
       SET self_fulfillment_status = 'suspended',
           fulfillment_suspended_reason = 'commission_overdue',
           fulfillment_suspended_at = now()
       WHERE id = $1 AND self_fulfillment_status = 'approved'
       RETURNING id`,
      [row.id]
    );
    if (updated.rows?.length) suspended += 1;
  }
  return suspended;
}

export {
  createCharge,
  updateCharge,
  cancelCharge,
  getLedger,
  registerPayment,
  restoreIfOverdueCleared,
  suspendOverdueBusinesses,
};
export default {
  createCharge,
  updateCharge,
  cancelCharge,
  getLedger,
  registerPayment,
  restoreIfOverdueCleared,
  suspendOverdueBusinesses,
};
