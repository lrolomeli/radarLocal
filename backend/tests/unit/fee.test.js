import { computeDeliveryFee } from "../../src/services/orderService.js";

describe("computeDeliveryFee", () => {
  const config = { metersPerPeso: 25, pesoPerProduct: 1, pesoPerKg: 2 };

  it("cobra 0 sin distancia ni productos", () => {
    expect(computeDeliveryFee(0, [], config)).toBe(0);
  });

  it("aplica el ejemplo del flujo: 256 m y 4 medios kilos → 15", () => {
    const items = [{ unit_key: "kg", quantity: 0.5 }, { unit_key: "kg", quantity: 0.5 },
      { unit_key: "kg", quantity: 0.5 }, { unit_key: "kg", quantity: 0.5 }];
    expect(computeDeliveryFee(0.256, items, config)).toBe(15);
  });

  it("redondea la distancia con techo: 256 m → 11", () => {
    expect(computeDeliveryFee(0.256, [], config)).toBe(11);
  });

  it("cobra 1 peso por producto no-kg", () => {
    expect(computeDeliveryFee(0, [{ unit_key: "pieces", quantity: 3 }], config)).toBe(3);
    expect(computeDeliveryFee(0, [{ unit_key: "l", quantity: 2 }], config)).toBe(2);
  });

  it("cobra 2 pesos por kilo", () => {
    expect(computeDeliveryFee(0, [{ unit_key: "kg", quantity: 2 }], config)).toBe(4);
    expect(computeDeliveryFee(0, [{ unit_key: "kg", quantity: 0.25 }], config)).toBe(0.5);
  });

  it("suma distancia y productos", () => {
    const items = [{ unit_key: "kg", quantity: 1 }, { unit_key: "pieces", quantity: 1 }];
    expect(computeDeliveryFee(0.1, items, config)).toBe(4 + 3);
  });

  it("usa tarifas configurables", () => {
    const custom = { metersPerPeso: 10, pesoPerProduct: 2, pesoPerKg: 5 };
    expect(computeDeliveryFee(0.05, [{ unit_key: "kg", quantity: 1 }], custom)).toBe(5 + 5);
  });

  it("soporta config vacía con defaults", () => {
    expect(computeDeliveryFee(0.05, [{ unit_key: "pieces", quantity: 1 }])).toBe(2 + 1);
  });
});
