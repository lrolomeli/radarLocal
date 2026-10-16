import { computeDeliveryFee } from "../../helpers/delivery.js";

describe("computeDeliveryFee", () => {
  it("cobra 0 sin distancia", () => {
    expect(computeDeliveryFee(0)).toBe(0);
    expect(computeDeliveryFee(undefined)).toBe(0);
  });

  it("usa el default (bloques de 100 m a $4) con redondeo arriba", () => {
    expect(computeDeliveryFee(0.05)).toBe(4);
    expect(computeDeliveryFee(0.1)).toBe(4);
    expect(computeDeliveryFee(0.101)).toBe(8);
    expect(computeDeliveryFee(0.2)).toBe(8);
    expect(computeDeliveryFee(0.256)).toBe(12);
  });

  it("respeta el tamaño y precio de bloque configurados", () => {
    expect(computeDeliveryFee(0.15, { blockMeters: 50, blockPrice: 10 })).toBe(30);
    expect(computeDeliveryFee(0.1, { blockMeters: 1000, blockPrice: 25 })).toBe(25);
  });

  it("no cobra si el tamaño de bloque es inválido", () => {
    expect(computeDeliveryFee(0.5, { blockMeters: 0, blockPrice: 4 })).toBe(0);
  });
});
