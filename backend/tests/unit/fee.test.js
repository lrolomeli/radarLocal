import { computeDeliveryFee } from "../../src/services/orderService.js";

describe("computeDeliveryFee", () => {
  const config = { baseFee: 10, itemsStep: 7 };

  it("cobra 0 sin artículos", () => {
    expect(computeDeliveryFee(0, config)).toBe(0);
  });

  it("cobra 1 tarifa base de 1 a 7 artículos", () => {
    expect(computeDeliveryFee(1, config)).toBe(10);
    expect(computeDeliveryFee(7, config)).toBe(10);
  });

  it("cobra 2 tarifas con 8 artículos (8 → $20)", () => {
    expect(computeDeliveryFee(8, config)).toBe(20);
    expect(computeDeliveryFee(14, config)).toBe(20);
  });

  it("escala por bloques de 7", () => {
    expect(computeDeliveryFee(15, config)).toBe(30);
    expect(computeDeliveryFee(21, config)).toBe(30);
    expect(computeDeliveryFee(22, config)).toBe(40);
  });

  it("usa la base configurable", () => {
    expect(computeDeliveryFee(8, { baseFee: 15, itemsStep: 7 })).toBe(30);
  });

  it("soporta pasos distintos de 7", () => {
    expect(computeDeliveryFee(3, { baseFee: 10, itemsStep: 3 })).toBe(10);
    expect(computeDeliveryFee(4, { baseFee: 10, itemsStep: 3 })).toBe(20);
  });
});
