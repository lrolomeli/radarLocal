import { describe, expect, it } from "vitest";
import {
  getDeliveryBreakdown,
  isDriverRiskMode,
  isOrderServiceMode,
  showsServiceLine,
} from "./pricing.js";

describe("pricing", () => {
  it("reconoce los modos de precio", () => {
    expect(isOrderServiceMode("order_service")).toBe(true);
    expect(isDriverRiskMode("driver_risk")).toBe(true);
    expect(isOrderServiceMode("driver_risk")).toBe(false);
  });

  it("muestra la línea de servicio solo en order_service con comisión", () => {
    expect(
      showsServiceLine({
        pricing_mode: "order_service",
        commission_mode: "platform",
        commission_amount: 3,
      })
    ).toBe(true);
    expect(
      showsServiceLine({
        pricing_mode: "order_service",
        commission_mode: "driver_risk",
        commission_amount: 3,
      })
    ).toBe(false);
  });

  it("calcula envío gratis y descuento restante con cupón", () => {
    expect(getDeliveryBreakdown({ delivery_fee: 10, discount_amount: 15, discount_kind: "coupon" })).toEqual({
      isFree: true,
      effectiveFee: 0,
      remainingDiscount: 5,
    });
  });

  it("ignora descuentos que no son cupón y tolera valores inválidos", () => {
    expect(getDeliveryBreakdown({ delivery_fee: 10, discount_amount: 5, discount_kind: "promo" })).toEqual({
      isFree: false,
      effectiveFee: 10,
      remainingDiscount: 0,
    });
    expect(getDeliveryBreakdown({})).toEqual({ isFree: true, effectiveFee: 0, remainingDiscount: 0 });
  });
});
