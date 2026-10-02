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

const parseRate = (value, { min, max, code, label, exclusiveMin = false }) => {
  const parsed = parseFloat(value);
  const belowMin = exclusiveMin ? parsed <= min : parsed < min;
  if (Number.isNaN(parsed) || belowMin || parsed > max) {
    throw new ValidationError(`${label} fuera de rango`, code);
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
    const delivery = await settingsRepo.getDeliveryConfig(req.db);
    const reputation = await settingsRepo.getReputationConfig(req.db);
    res.json({
      ...all,
      commission_rate: commissionRate,
      pricing_mode: pricingMode,
      driver_max_active_orders: driverConfig.maxActiveOrders,
      driver_stall_timeout_minutes: stallTimeout,
      office,
      delivery: {
        meters_per_peso: delivery.metersPerPeso,
        peso_per_product: delivery.pesoPerProduct,
        peso_per_kg: delivery.pesoPerKg,
      },
      reputation: {
        base_limit: reputation.baseLimit,
        limit_step: reputation.limitStep,
        max_order: reputation.maxOrder,
      },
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

    if (body.delivery_meters_per_peso !== undefined) {
      updates.delivery_meters_per_peso = parseRate(body.delivery_meters_per_peso, {
        min: 0,
        max: 100000,
        exclusiveMin: true,
        code: "invalid_delivery_meters_per_peso",
        label: "Los metros por peso",
      });
    }

    if (body.delivery_peso_per_product !== undefined) {
      updates.delivery_peso_per_product = parseRate(body.delivery_peso_per_product, {
        min: 0,
        max: 10000,
        code: "invalid_delivery_peso_per_product",
        label: "El precio por producto",
      });
    }

    if (body.delivery_peso_per_kg !== undefined) {
      updates.delivery_peso_per_kg = parseRate(body.delivery_peso_per_kg, {
        min: 0,
        max: 10000,
        code: "invalid_delivery_peso_per_kg",
        label: "El precio por kilo",
      });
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

    if (body.reputation_base_limit !== undefined || body.reputation_max_order !== undefined) {
      const current = await settingsRepo.getReputationConfig(req.db);
      const baseLimit =
        body.reputation_base_limit !== undefined
          ? parseRate(body.reputation_base_limit, {
              min: 0,
              max: 1000000,
              code: "invalid_reputation_base_limit",
              label: "El límite inicial",
            })
          : current.baseLimit;
      const maxOrder =
        body.reputation_max_order !== undefined
          ? parseRate(body.reputation_max_order, {
              min: 0,
              max: 1000000,
              exclusiveMin: true,
              code: "invalid_reputation_max_order",
              label: "El tope máximo de compra",
            })
          : current.maxOrder;
      if (baseLimit > maxOrder) {
        throw new ValidationError(
          "El límite inicial no puede superar el tope máximo de compra",
          "invalid_reputation_limits"
        );
      }
      if (body.reputation_base_limit !== undefined) updates.reputation_base_limit = baseLimit;
      if (body.reputation_max_order !== undefined) updates.reputation_max_order = maxOrder;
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
