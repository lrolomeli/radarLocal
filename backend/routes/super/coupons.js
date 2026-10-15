import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { ValidationError, NotFoundError } from "../../src/errors/AppError.js";
import couponRepo from "../../src/repositories/couponRepository.js";

const normalizeCode = (code) => String(code || "").trim().toUpperCase();

const parseCouponPayload = (body, { partial = false } = {}) => {
  const data = {};

  if (!partial || body.code !== undefined) {
    const code = normalizeCode(body.code);
    if (!code) throw new ValidationError("El código es requerido", "coupon_code_required");
    if (code.length > 40) throw new ValidationError("El código es muy largo", "coupon_code_too_long");
    data.code = code;
  }

  if (body.description !== undefined) {
    data.description = String(body.description).slice(0, 500);
  }

  if (body.business_id !== undefined) {
    if (body.business_id === null || body.business_id === "") {
      data.businessId = null;
    } else {
      const businessId = parseInt(body.business_id, 10);
      if (Number.isNaN(businessId)) {
        throw new ValidationError("Negocio inválido", "invalid_coupon_business");
      }
      data.businessId = businessId;
    }
  }

  if (body.active !== undefined) {
    data.active = body.active === true || body.active === "true";
  }

  if (body.expires_at !== undefined) {
    if (!body.expires_at) {
      data.expiresAt = null;
    } else {
      const date = new Date(body.expires_at);
      if (Number.isNaN(date.getTime())) {
        throw new ValidationError("Fecha de expiración inválida", "invalid_coupon_expires_at");
      }
      data.expiresAt = date.toISOString();
    }
  }

  return data;
};

export default () => {
  const router = express.Router();
  router.use(authenticate, requireSuperAdmin);

  router.get(
    "/coupons",
    asyncHandler(async (req, res) => {
      res.json(await couponRepo.listCoupons(req.db, { search: req.query.search }));
    })
  );

  router.post(
    "/coupons",
    asyncHandler(async (req, res) => {
      const data = parseCouponPayload(req.body || {});
      res.status(201).json(await couponRepo.createCoupon(req.db, data));
    })
  );

  router.put(
    "/coupons/:id",
    asyncHandler(async (req, res) => {
      const id = parseInt(req.params.id, 10);
      const existing = await couponRepo.findCouponById(req.db, id);
      if (!existing) throw new NotFoundError("Cupón no encontrado");
      const data = parseCouponPayload(req.body || {}, { partial: true });
      if (existing.system_kind) {
        const extra = Object.keys(data).filter((key) => key !== "active");
        if (extra.length) {
          throw new ValidationError(
            "Los cupones automáticos solo se pueden activar o desactivar",
            "coupon_system_readonly"
          );
        }
      }
      res.json(await couponRepo.updateCoupon(req.db, id, data));
    })
  );

  router.delete(
    "/coupons/:id",
    asyncHandler(async (req, res) => {
      const id = parseInt(req.params.id, 10);
      const existing = await couponRepo.findCouponById(req.db, id);
      if (!existing) throw new NotFoundError("Cupón no encontrado");
      if (existing.system_kind) {
        throw new ValidationError(
          "Los cupones automáticos no se pueden eliminar",
          "coupon_system_readonly"
        );
      }
      await couponRepo.deleteCoupon(req.db, id);
      res.status(204).end();
    })
  );

  return router;
};
