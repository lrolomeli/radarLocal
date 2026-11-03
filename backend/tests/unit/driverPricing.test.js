import {
  computeDriverFee,
  computeDriverFeeBreakdown,
  normalizeDriverPricing,
} from "../../helpers/driverPricing.js";

const driver = {
  delivery_block_meters: 250,
  delivery_block_price: 5,
  risk_fee_pct: 10,
};

describe("tarifa del repartidor por bloques", () => {
  it("usa 5 pesos por cada 250 metros redondeando hacia arriba", () => {
    expect(computeDriverFee(driver, 0.25)).toBe(5);
    expect(computeDriverFee(driver, 0.251)).toBe(10);
    expect(computeDriverFee(driver, 1)).toBe(20);
    expect(computeDriverFee(driver, 1.1)).toBe(25);
  });

  it("respeta el bloque y precio configurados", () => {
    expect(
      computeDriverFee({ delivery_block_meters: 200, delivery_block_price: 4 }, 0.401)
    ).toBe(12);
  });

  it("normaliza los defaults del repartidor", () => {
    expect(normalizeDriverPricing({})).toMatchObject({
      delivery_block_meters: 250,
      delivery_block_price: 5,
      risk_fee_pct: 5,
    });
  });
});

describe("desglose envío + comisión del repartidor", () => {
  it("suma la comisión del repartidor sobre el subtotal", () => {
    const breakdown = computeDriverFeeBreakdown(driver, 1, { subtotal: 105 });
    expect(breakdown).toEqual({
      distance_fee: 20,
      risk_fee: 11,
      risk_rate: 10,
      driver_commission: 11,
      commission_rate: 10,
      service_amount: 31,
      total: 31,
    });
  });
});
