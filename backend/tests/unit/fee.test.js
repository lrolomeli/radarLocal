import { computeDeliveryFee } from "../../helpers/delivery.js";

describe("computeDeliveryFee", () => {
  it("cobra 0 sin distancia", () => {
    expect(computeDeliveryFee(0)).toBe(0);
    expect(computeDeliveryFee(undefined)).toBe(0);
  });

  it("cobra $5 por cada bloque de 100 m (redondeo arriba)", () => {
    expect(computeDeliveryFee(0.05)).toBe(5);
    expect(computeDeliveryFee(0.1)).toBe(5);
    expect(computeDeliveryFee(0.101)).toBe(10);
    expect(computeDeliveryFee(0.2)).toBe(10);
    expect(computeDeliveryFee(0.256)).toBe(15);
  });
});
