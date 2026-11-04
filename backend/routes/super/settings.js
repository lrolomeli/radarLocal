import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { ValidationError } from "../../src/errors/AppError.js";
import settingsRepo from "../../src/repositories/settingsRepository.js";

const parseRate = (value, { min, max, code, label, exclusiveMin = false }) => {
  const parsed = parseFloat(value);
  const belowMin = exclusiveMin ? parsed <= min : parsed < min;
  if (Number.isNaN(parsed) || belowMin || parsed > max) {
    throw new ValidationError(`${label} fuera de rango`, code);
  }
  return parsed;
};

const RATE_SETTINGS = [
  {
    key: "platform_fee_rate",
    code: "invalid_platform_fee_rate",
    message: "La comisión de Aytencargo debe estar entre 0 y 100",
  },
];

const INTEGER_SETTINGS = [
  {
    key: "platform_fee_grace_days",
    min: 0,
    max: 365,
    code: "invalid_platform_fee_grace_days",
    message: "Los días de gracia deben estar entre 0 y 365",
  },
  {
    key: "loyalty_coupon_orders",
    min: 1,
    max: 1000,
    code: "invalid_loyalty_coupon_orders",
    message: "El cupón de lealtad debe otorgarse cada 1 a 1000 entregas",
  },
  {
    key: "order_max_items",
    min: 1,
    max: 1000,
    code: "invalid_order_max_items",
    message: "El máximo de artículos por pedido debe estar entre 1 y 1000",
  },
  {
    key: "delivery_block_meters",
    min: 1,
    max: 10000,
    code: "invalid_delivery_block_meters",
    message: "El tamaño del bloque de envío debe ser un entero entre 1 y 10000 metros",
    parse: Number,
  },
  {
    key: "delivery_block_price",
    min: 1,
    max: 10000,
    code: "invalid_delivery_block_price",
    message: "El precio del bloque de envío debe ser un entero entre 1 y 10000",
    parse: Number,
  },
  {
    key: "driver_max_active_orders",
    min: 1,
    max: 50,
    code: "invalid_max_active_orders",
    message: "El tope de entregas activas debe estar entre 1 y 50",
  },
  {
    key: "driver_stall_timeout_minutes",
    min: 5,
    max: 1440,
    code: "invalid_stall_timeout",
    message: "El tiempo límite debe estar entre 5 y 1440 minutos",
  },
  {
    key: "driver_offer_timeout_minutes",
    min: 1,
    max: 1440,
    code: "invalid_offer_timeout",
    message: "El tiempo para aceptar una solicitud debe estar entre 1 y 1440 minutos",
  },
];

const collectRates = (body, updates) => {
  for (const setting of RATE_SETTINGS) {
    if (body[setting.key] === undefined) continue;
    const value = parseFloat(body[setting.key]);
    if (Number.isNaN(value) || value < 0 || value > 100) {
      throw new ValidationError(setting.message, setting.code);
    }
    updates[setting.key] = value;
  }
};

const collectIntegers = (body, updates) => {
  for (const setting of INTEGER_SETTINGS) {
    if (body[setting.key] === undefined) continue;
    const parse = setting.parse || parseInt;
    const value = parse(body[setting.key], 10);
    if (!Number.isInteger(value) || value < setting.min || value > setting.max) {
      throw new ValidationError(setting.message, setting.code);
    }
    updates[setting.key] = value;
  }
};

const VALUATION_SETTINGS = [
  {
    key: "valuation_revenue_multiple_low",
    label: "El múltiplo de ingreso mínimo",
  },
  {
    key: "valuation_revenue_multiple_high",
    label: "El múltiplo de ingreso máximo",
  },
  {
    key: "valuation_gmv_multiple_low",
    label: "El múltiplo de GMV mínimo",
  },
  {
    key: "valuation_gmv_multiple_high",
    label: "El múltiplo de GMV máximo",
  },
];

const collectValuation = (body, updates) => {
  for (const setting of VALUATION_SETTINGS) {
    if (body[setting.key] === undefined) continue;
    const value = parseFloat(body[setting.key]);
    if (Number.isNaN(value) || value < 0 || value > 100) {
      throw new ValidationError(
        `${setting.label} debe estar entre 0 y 100`,
        `invalid_${setting.key}`
      );
    }
    updates[setting.key] = value;
  }
};

const collectFlags = (body, updates) => {
  if (body.platform_fee_auto_suspend === undefined) return;
  updates.platform_fee_auto_suspend =
    body.platform_fee_auto_suspend === true ||
    body.platform_fee_auto_suspend === "true"
      ? 1
      : 0;
};

const collectLateNightModal = (body, updates) => {
  if (body.late_night_modal_enabled !== undefined) {
    updates.late_night_modal_enabled =
      body.late_night_modal_enabled === true || body.late_night_modal_enabled === "true"
        ? 1
        : 0;
  }

  const textFields = [
    {
      key: "late_night_modal_title",
      label: "El título del modal",
      max: 120,
      code: "invalid_late_night_modal_title",
    },
    {
      key: "late_night_modal_body",
      label: "El texto del modal",
      max: 2000,
      code: "invalid_late_night_modal_body",
    },
    {
      key: "late_night_modal_cta",
      label: "El texto del botón",
      max: 60,
      code: "invalid_late_night_modal_cta",
    },
  ];

  for (const field of textFields) {
    if (body[field.key] === undefined) continue;
    const value = String(body[field.key] ?? "").trim();
    if (!value || value.length > field.max) {
      throw new ValidationError(
        `${field.label} debe tener entre 1 y ${field.max} caracteres`,
        field.code
      );
    }
    updates[field.key] = value;
  }

  if (body.late_night_modal_business_slug !== undefined) {
    const value = String(body.late_night_modal_business_slug ?? "")
      .trim()
      .toLowerCase();
    if (value && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
      throw new ValidationError(
        "El slug del negocio no es válido",
        "invalid_late_night_modal_business_slug"
      );
    }
    updates.late_night_modal_business_slug = value;
  }
};

const collectReputation = async (db, body, updates) => {
  if (body.reputation_base_limit === undefined && body.reputation_max_order === undefined) return;
  const current = await settingsRepo.getReputationConfig(db);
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
};

const collectSettingsUpdates = async (db, body) => {
  const normalized = { ...body };
  if (normalized.platform_fee_rate === undefined) {
    normalized.platform_fee_rate =
      normalized.commission_rate ?? normalized.business_commission_rate;
  }
  if (normalized.platform_fee_grace_days === undefined) {
    normalized.platform_fee_grace_days = normalized.business_commission_grace_days;
  }
  if (normalized.platform_fee_auto_suspend === undefined) {
    normalized.platform_fee_auto_suspend = normalized.business_commission_auto_suspend;
  }

  const updates = {};
  collectRates(normalized, updates);
  collectIntegers(normalized, updates);
  collectFlags(normalized, updates);
  collectValuation(normalized, updates);
  collectLateNightModal(normalized, updates);
  await collectReputation(db, normalized, updates);
  return updates;
};

export default () => {
  const router = express.Router();

  router.get("/settings", asyncHandler(async (req, res) => {
    const all = await settingsRepo.getAll(req.db);
    const platformFee = await settingsRepo.getPlatformFeeConfig(req.db);
    const driverConfig = await settingsRepo.getDriverConfig(req.db);
    const stallTimeout = await settingsRepo.getStallTimeoutMinutes(req.db);
    const offerTimeout = await settingsRepo.getDriverOfferTimeoutMinutes(req.db);
    const orderMaxItems = await settingsRepo.getOrderMaxItems(req.db);
    const deliveryBlockMeters = await settingsRepo.getDeliveryBlockMeters(req.db);
    const deliveryBlockPrice = await settingsRepo.getDeliveryBlockPrice(req.db);
    const reputation = await settingsRepo.getReputationConfig(req.db);
    const lateNightModal = await settingsRepo.getLateNightModalConfig(req.db);
    res.json({
      ...all,
      platform_fee_rate: platformFee.rate,
      platform_fee_grace_days: platformFee.graceDays,
      platform_fee_auto_suspend: platformFee.autoSuspend,
      // Alias de compatibilidad para clientes antiguos.
      commission_rate: platformFee.rate,
      commission_mode: "driver_risk",
      store_commission_rate: 0,
      business_commission_rate: platformFee.rate,
      business_commission_grace_days: platformFee.graceDays,
      business_commission_auto_suspend: platformFee.autoSuspend,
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
      late_night_modal_enabled: lateNightModal.enabled,
      late_night_modal_title: lateNightModal.title,
      late_night_modal_body: lateNightModal.body,
      late_night_modal_cta: lateNightModal.cta,
      late_night_modal_business_slug: lateNightModal.businessSlug,
    });
  }));

  router.put("/settings", asyncHandler(async (req, res) => {
    const body = req.body || {};
    const updates = await collectSettingsUpdates(req.db, body);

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
