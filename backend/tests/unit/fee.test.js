import { computeDeliveryFee } from "../../helpers/delivery.js";

describe("computeDeliveryFee", () => {
  it("cobra 0 sin distancia ni productos", () => {
    expect(computeDeliveryFee(0, [])).toBe(0);
  });

  it("cobra $5 por cada bloque de 100 m (redondeo arriba)", () => {
    expect(computeDeliveryFee(0.05, [])).toBe(5);
    expect(computeDeliveryFee(0.1, [])).toBe(5);
    expect(computeDeliveryFee(0.101, [])).toBe(10);
    expect(computeDeliveryFee(0.2, [])).toBe(10);
    expect(computeDeliveryFee(0.256, [])).toBe(15);
  });

  it("cobra 1 peso por producto no-kg", () => {
    expect(computeDeliveryFee(0, [{ unit_key: "pieces", quantity: 3 }])).toBe(3);
    expect(computeDeliveryFee(0, [{ unit_key: "l", quantity: 2 }])).toBe(2);
  });

  it("cobra 2 pesos por kilo", () => {
    expect(computeDeliveryFee(0, [{ unit_key: "kg", quantity: 2 }])).toBe(4);
    expect(computeDeliveryFee(0, [{ unit_key: "kg", quantity: 0.25 }])).toBe(0.5);
  });

  it("suma distancia y productos", () => {
    const items = [{ unit_key: "kg", quantity: 1 }, { unit_key: "pieces", quantity: 1 }];
    expect(computeDeliveryFee(0.1, items)).toBe(5 + 2 + 1);
  });
});
