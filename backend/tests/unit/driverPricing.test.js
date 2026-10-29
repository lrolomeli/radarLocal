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
      risk_fee_pct: 10,
    });
  });
});

describe("desglose envío + riesgo", () => {
  it("suma riesgo solo en modo driver_risk", () => {
    const platform = computeDriverFeeBreakdown(driver, 1, { subtotal: 100, mode: "platform" });
    expect(platform).toEqual({
      distance_fee: 20,
      risk_fee: 0,
      risk_rate: null,
      total: 20,
    });

    const risk = computeDriverFeeBreakdown(driver, 1, {
      subtotal: 105,
      mode: "driver_risk",
    });
    expect(risk).toEqual({
      distance_fee: 20,
      risk_fee: 11,
      risk_rate: 10,
      total: 31,
    });
  });
});
