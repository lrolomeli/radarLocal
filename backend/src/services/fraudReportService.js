import { commissionShare } from "../../helpers/driverReputation.js";
import { saveImageFile } from "../../helpers/images.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import fraudReportRepo from "../repositories/fraudReportRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import userRepo from "../repositories/userRepository.js";
import notificationService from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import suspensionNotifications from "./suspensionNotifications.js";
import { broadcastDrivers, emitOrder, serializeOrder } from "./orderEvents.js";
import driverService from "./driverService.js";
import driverRatingService from "./driverRatingService.js";

const MAX_EVIDENCE = 5;
const SUSPENSION_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const RETURN_TIMEOUT_DEFAULT = 3;

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

const toNum = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const isSuspendedRow = (user) =>
  Boolean(
    user?.suspended &&
      (user.suspended_permanent ||
        (user.suspended_until && new Date(user.suspended_until) > new Date()))
  );

function serializeReport(report) {
  if (!report) return null;
  return {
    ...report,
    driver_payout: report.driver_payout === null ? null : Number(report.driver_payout),
    evidence_urls: Array.isArray(report.evidence_urls) ? report.evidence_urls : [],
  };
}

async function recomputeCustomerSuspension(db, uid) {
  const penalties = await fraudReportRepo.listActiveByCustomer(db, uid);
  const count = penalties.length;
  let suspended = false;
  let permanent = false;
  let reason = null;
  let until = null;

  if (count >= 2) {
    suspended = true;
    permanent = true;
    reason = "Múltiples reportes de pedido fraudulento";
  } else if (count === 1) {
    const base = new Date(penalties[0].completed_at || penalties[0].created_at).getTime();
    const end = base + SUSPENSION_WEEK_MS;
    if (end > Date.now()) {
      suspended = true;
      reason = "Reporte de pedido fraudulento";
      until = new Date(end).toISOString();
    }
  }

  await userRepo.setSuspension(db, uid, {
    suspended,
    reason,
    until,
    permanent,
    negativePoints: count,
  });

  return { count, suspended, permanent, until, reason };
}

async function reportFraud(db, tx, user, orderId, { reason, files = [] } = {}) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const order = await orderRepo.findById(db, id);
  if (!order || order.driver_id !== user.uid) {
    throw new ForbiddenError("No tienes este pedido asignado", "not_your_delivery");
  }
  if (order.status !== "arrived") {
    throw new ConflictError("El pedido aún no está en tu domicilio", "invalid_status");
  }

  const text = String(reason || "").trim();
  if (text.length < 5) {
    throw new ValidationError("Describe lo sucedido", "reason_required");
  }
  const images = Array.isArray(files) ? files.slice(0, MAX_EVIDENCE) : [];
  if (!images.length) {
    throw new ValidationError("Adjunta al menos una captura de la conversación", "evidence_required");
  }

  const existing = await fraudReportRepo.findByOrder(db, order.id);
  if (existing) {
    throw new ConflictError("Este pedido ya tiene un reporte de fraude", "already_reported");
  }

  const evidenceUrls = [];
  for (const file of images) {
    evidenceUrls.push(await saveImageFile(file, "reports", "fraud"));
  }

  const report = await tx(async (q) => {
    const created = await fraudReportRepo.create(q, {
      orderId: order.id,
      driverId: user.uid,
      customerId: order.user_id,
      reason: text.slice(0, 1000),
      evidenceUrls,
    });
    await orderRepo.updateStatus(q, order.id, {
      status: "unfulfilled",
      unfulfilled_reason: `Reporte de fraude, pendiente de devolución: ${text.slice(0, 300)}`,
    });
    return created;
  });

  const full = await orderRepo.findById(db, order.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  await safeNotify(superAlerts.notifyFraudReport(db, full));

  return { report: serializeReport(report), order: serializeOrder(full) };
}

async function completeReturn(db, tx, user, reportId, { code } = {}) {
  const id = parseInt(reportId, 10);
  if (!id) throw new ValidationError("Reporte inválido", "invalid_report");

  const report = await fraudReportRepo.findById(db, id);
  if (!report || report.driver_id !== user.uid) {
    throw new ForbiddenError("No tienes este reporte asignado", "not_your_report");
  }
  if (report.status !== "pending_return") {
    throw new ConflictError("La devolución ya no está pendiente", "invalid_status");
  }

  const order = await orderRepo.findById(db, report.order_id);
  const expected = String(order?.delivery_code || "").trim();
  if (!code || String(code).trim() !== expected) {
    throw new ValidationError("El código de devolución no es correcto", "invalid_delivery_code");
  }

  const driverConfig = await settingsRepo.getDriverConfig(db);
  const payout =
    Math.round(
      (toNum(order.delivery_fee) + commissionShare(order.commission_amount, driverConfig.commissionShare)) *
        100
    ) / 100;

  const completed = await tx(async (q) => fraudReportRepo.complete(q, report.id, payout));
  if (!completed) throw new ConflictError("La devolución ya no está pendiente", "invalid_status");

  await driverService.awardLevelPoints(db, report.driver_id, 20);
  const suspension = await recomputeCustomerSuspension(db, report.customer_id);
  if (suspension.suspended) {
    await safeNotify(
      suspensionNotifications.notifyCustomerSuspended(db, report.customer_id, suspension)
    );
  }

  return {
    report: serializeReport(await fraudReportRepo.findById(db, report.id)),
    payout,
    suspension,
  };
}

async function expireStaleReturns(db) {
  const days = await settingsRepo.getNumber(db, "driver_return_timeout_days", RETURN_TIMEOUT_DEFAULT);
  const expired = await fraudReportRepo.listExpiredPending(db, days > 0 ? days : RETURN_TIMEOUT_DEFAULT);
  for (const report of expired) {
    const failed = await fraudReportRepo.fail(db, report.id);
    if (!failed) continue;
    await driverService.penalizeLevelPoints(db, report.driver_id, 40);
    await driverRatingService.applyFailedReturnPenalty(db, report.driver_id);
    await safeNotify(
      suspensionNotifications.notifyDriverReturnFailed(db, report.driver_id, {
        orderId: report.order_id,
      })
    );
  }
  return expired.length;
}

async function listDriverReturns(db, uid) {
  await expireStaleReturns(db);
  const rows = await fraudReportRepo.listByDriver(db, uid);
  return rows.map(serializeReport);
}

async function customerSuspension(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  const active = await fraudReportRepo.listActiveByCustomer(db, uid);
  return {
    negative_points: Number(user.reputation_negative_points) || active.length,
    suspended: isSuspendedRow(user),
    suspended_permanent: Boolean(user.suspended_permanent),
    suspended_until: user.suspended_until || null,
    suspension_reason: user.suspension_reason || null,
  };
}

export {
  reportFraud,
  completeReturn,
  expireStaleReturns,
  listDriverReturns,
  customerSuspension,
  recomputeCustomerSuspension,
  isSuspendedRow,
  serializeReport,
};
export default {
  reportFraud,
  completeReturn,
  expireStaleReturns,
  listDriverReturns,
  customerSuspension,
  recomputeCustomerSuspension,
  isSuspendedRow,
  serializeReport,
};
