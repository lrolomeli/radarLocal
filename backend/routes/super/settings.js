import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { ValidationError } from "../../src/errors/AppError.js";
import settingsRepo from "../../src/repositories/settingsRepository.js";
import { PRICING_MODES, normalizePricingMode } from "../../helpers/pricing.js";

const parseCoordinate = (value, { min, max, code, label }) => {
  if (value === "" || value === null || value === undefined) return "";
  const parsed = parseFloat(value);
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    throw new ValidationError(`${label} inválida`, code);
  }
  return parsed;
};

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/settings", asyncHandler(async (req, res) => {
    const all = await settingsRepo.getAll(req.db);
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    const pricingMode = await settingsRepo.getPricingMode(req.db);
    const driverConfig = await settingsRepo.getDriverConfig(req.db);
    const stallTimeout = await settingsRepo.getStallTimeoutMinutes(req.db);
    const office = await settingsRepo.getOfficeConfig(req.db);
    res.json({
      ...all,
      commission_rate: commissionRate,
      pricing_mode: pricingMode,
      driver_max_active_orders: driverConfig.maxActiveOrders,
      driver_stall_timeout_minutes: stallTimeout,
      office,
    });
  }));

  router.put("/settings", asyncHandler(async (req, res) => {
    const body = req.body || {};
    const updates = {};

    if (body.commission_rate !== undefined) {
      const rate = parseFloat(body.commission_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        throw new ValidationError("La comisión debe estar entre 0 y 100", "invalid_commission_rate");
      }
      updates.commission_rate = rate;
    }

    if (body.pricing_mode !== undefined) {
      if (!PRICING_MODES.includes(body.pricing_mode)) {
        throw new ValidationError(
          "El modo de precio debe ser 'per_product' u 'order_service'",
          "invalid_pricing_mode"
        );
      }
      updates.pricing_mode = normalizePricingMode(body.pricing_mode);
    }

    if (body.driver_max_active_orders !== undefined) {
      const value = parseInt(body.driver_max_active_orders, 10);
      if (!Number.isInteger(value) || value < 1 || value > 50) {
        throw new ValidationError(
          "El tope de entregas activas debe estar entre 1 y 50",
          "invalid_max_active_orders"
        );
      }
      updates.driver_max_active_orders = value;
    }

    if (body.driver_stall_timeout_minutes !== undefined) {
      const value = parseInt(body.driver_stall_timeout_minutes, 10);
      if (!Number.isInteger(value) || value < 5 || value > 1440) {
        throw new ValidationError(
          "El tiempo límite debe estar entre 5 y 1440 minutos",
          "invalid_stall_timeout"
        );
      }
      updates.driver_stall_timeout_minutes = value;
    }

    if (body.office_address !== undefined) {
      updates.office_address = String(body.office_address).slice(0, 500);
    }
    if (body.office_latitude !== undefined) {
      updates.office_latitude = parseCoordinate(body.office_latitude, {
        min: -90,
        max: 90,
        code: "invalid_office_latitude",
        label: "Latitud de oficina",
      });
    }
    if (body.office_longitude !== undefined) {
      updates.office_longitude = parseCoordinate(body.office_longitude, {
        min: -180,
        max: 180,
        code: "invalid_office_longitude",
        label: "Longitud de oficina",
      });
    }

    if (!Object.keys(updates).length) {
      throw new ValidationError("Nada que actualizar", "nothing_to_update");
    }

    for (const [key, value] of Object.entries(updates)) {
      await settingsRepo.set(req.db, key, value);
    }

    res.json({ ...updates });
  }));

  return router;
};
