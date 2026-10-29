import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { ValidationError } from "../../src/errors/AppError.js";
import settingsRepo from "../../src/repositories/settingsRepository.js";
import { COMMISSION_MODES } from "../../helpers/pricing.js";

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

  router.get("/settings", asyncHandler(async (req, res) => {
    const all = await settingsRepo.getAll(req.db);
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    const commissionMode = await settingsRepo.getCommissionMode(req.db);
    const storeCommissionRate = await settingsRepo.getStoreCommissionRate(req.db);
    const driverConfig = await settingsRepo.getDriverConfig(req.db);
    const businessCommission = await settingsRepo.getBusinessCommissionConfig(req.db);
    const stallTimeout = await settingsRepo.getStallTimeoutMinutes(req.db);
    const offerTimeout = await settingsRepo.getDriverOfferTimeoutMinutes(req.db);
    const orderMaxItems = await settingsRepo.getOrderMaxItems(req.db);
    const deliveryBlockMeters = await settingsRepo.getDeliveryBlockMeters(req.db);
    const deliveryBlockPrice = await settingsRepo.getDeliveryBlockPrice(req.db);
    const reputation = await settingsRepo.getReputationConfig(req.db);
    res.json({
      ...all,
      commission_rate: commissionRate,
      commission_mode: commissionMode,
      store_commission_rate: storeCommissionRate,
      business_commission_rate: businessCommission.rate,
      business_commission_grace_days: businessCommission.graceDays,
      business_commission_auto_suspend: businessCommission.autoSuspend,
      loyalty_coupon_orders: await settingsRepo.getLoyaltyCouponOrders(req.db),
      driver_max_active_orders: driverConfig.maxActiveOrders,
      driver_stall_timeout_minutes: stallTimeout,
      driver_offer_timeout_minutes: offerTimeout,
      order_max_items: orderMaxItems,
      delivery_block_meters: deliveryBlockMeters,
      delivery_block_price: deliveryBlockPrice,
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

    if (body.commission_mode !== undefined) {
      const mode = String(body.commission_mode);
      if (!Object.values(COMMISSION_MODES).includes(mode)) {
        throw new ValidationError(
          "El modo de comisión debe ser platform o driver_risk",
          "invalid_commission_mode"
        );
      }
      updates.commission_mode = mode;
    }

    if (body.commission_rate !== undefined) {
      const rate = parseFloat(body.commission_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        throw new ValidationError("La comisión debe estar entre 0 y 100", "invalid_commission_rate");
      }
      updates.commission_rate = rate;
    }

    if (body.store_commission_rate !== undefined) {
      const rate = parseFloat(body.store_commission_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        throw new ValidationError(
          "La comisión de venta directa debe estar entre 0 y 100",
          "invalid_store_commission_rate"
        );
      }
      updates.store_commission_rate = rate;
    }

    if (body.business_commission_rate !== undefined) {
      const rate = parseFloat(body.business_commission_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        throw new ValidationError(
          "La comisión de negocios debe estar entre 0 y 100",
          "invalid_business_commission_rate"
        );
      }
      updates.business_commission_rate = rate;
    }

    if (body.business_commission_grace_days !== undefined) {
      const value = parseInt(body.business_commission_grace_days, 10);
      if (!Number.isInteger(value) || value < 0 || value > 365) {
        throw new ValidationError(
          "Los días de gracia deben estar entre 0 y 365",
          "invalid_business_commission_grace_days"
        );
      }
      updates.business_commission_grace_days = value;
    }

    if (body.business_commission_auto_suspend !== undefined) {
      updates.business_commission_auto_suspend =
        body.business_commission_auto_suspend === true ||
        body.business_commission_auto_suspend === "true"
          ? 1
          : 0;
    }

    if (body.loyalty_coupon_orders !== undefined) {
      const value = parseInt(body.loyalty_coupon_orders, 10);
      if (!Number.isInteger(value) || value < 1 || value > 1000) {
        throw new ValidationError(
          "El cupón de lealtad debe otorgarse cada 1 a 1000 entregas",
          "invalid_loyalty_coupon_orders"
        );
      }
      updates.loyalty_coupon_orders = value;
    }

    if (body.order_max_items !== undefined) {
      const value = parseInt(body.order_max_items, 10);
      if (!Number.isInteger(value) || value < 1 || value > 1000) {
        throw new ValidationError(
          "El máximo de artículos por pedido debe estar entre 1 y 1000",
          "invalid_order_max_items"
        );
      }
      updates.order_max_items = value;
    }

    if (body.delivery_block_meters !== undefined) {
      const value = Number(body.delivery_block_meters);
      if (!Number.isInteger(value) || value < 1 || value > 10000) {
        throw new ValidationError(
          "El tamaño del bloque de envío debe ser un entero entre 1 y 10000 metros",
          "invalid_delivery_block_meters"
        );
      }
      updates.delivery_block_meters = value;
    }

    if (body.delivery_block_price !== undefined) {
      const value = Number(body.delivery_block_price);
      if (!Number.isInteger(value) || value < 1 || value > 10000) {
        throw new ValidationError(
          "El precio del bloque de envío debe ser un entero entre 1 y 10000",
          "invalid_delivery_block_price"
        );
      }
      updates.delivery_block_price = value;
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

    if (body.driver_offer_timeout_minutes !== undefined) {
      const value = parseInt(body.driver_offer_timeout_minutes, 10);
      if (!Number.isInteger(value) || value < 1 || value > 1440) {
        throw new ValidationError(
          "El tiempo para aceptar una solicitud debe estar entre 1 y 1440 minutos",
          "invalid_offer_timeout"
        );
      }
      updates.driver_offer_timeout_minutes = value;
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
