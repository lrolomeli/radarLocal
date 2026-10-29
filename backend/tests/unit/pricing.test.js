import {
  computeRiskFee,
  computeServiceCommission,
  DEFAULT_COMMISSION_RATE,
} from "../../helpers/pricing.js";

describe("computeServiceCommission", () => {
  it("redondea la comisión hacia arriba a entero", () => {
    expect(computeServiceCommission(100, 10)).toBe(10);
    expect(computeServiceCommission(101, 10)).toBe(11);
    expect(computeServiceCommission(123.45, 10)).toBe(13);
  });

  it("no infla por error de punto flotante", () => {
    expect(computeServiceCommission(200, 10)).toBe(20);
    expect(computeServiceCommission(0.1, 10)).toBe(1);
  });

  it("sin comisión o sin subtotal devuelve 0", () => {
    expect(computeServiceCommission(100, 0)).toBe(0);
    expect(computeServiceCommission(0, 10)).toBe(0);
    expect(computeServiceCommission(null, 10)).toBe(0);
  });

  it("usa la comisión por defecto", () => {
    expect(computeServiceCommission(100)).toBe(
      computeServiceCommission(100, DEFAULT_COMMISSION_RATE)
    );
  });
});

describe("computeRiskFee", () => {
  it("redondea el riesgo hacia arriba al siguiente peso", () => {
    expect(computeRiskFee(100, 10)).toBe(10);
    expect(computeRiskFee(105, 10)).toBe(11);
    expect(computeRiskFee(101, 10)).toBe(11);
  });

  it("sin riesgo o sin subtotal devuelve 0", () => {
    expect(computeRiskFee(100, 0)).toBe(0);
    expect(computeRiskFee(0, 10)).toBe(0);
    expect(computeRiskFee(null, 10)).toBe(0);
  });
});
