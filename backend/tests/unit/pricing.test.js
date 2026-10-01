import {
  computePublicPrice,
  computeServiceCommission,
  computeUnitPrice,
  normalizePricingMode,
  DEFAULT_COMMISSION_RATE,
} from "../../helpers/pricing.js";

describe("computePublicPrice", () => {
  it("aplica el ejemplo del flujo: 27 * 1.05 → 29", () => {
    expect(computePublicPrice(27, 5)).toBe(29);
  });

  it("usa la comisión por defecto del 10%", () => {
    expect(computePublicPrice(27)).toBe(computePublicPrice(27, DEFAULT_COMMISSION_RATE));
    expect(computePublicPrice(27)).toBe(30);
  });

  it("redondea con techo a pesos enteros", () => {
    expect(computePublicPrice(10, 5)).toBe(11);
    expect(computePublicPrice(100, 5)).toBe(105);
    expect(computePublicPrice(19.01, 5)).toBe(20);
  });

  it("no infla por error de punto flotante", () => {
    expect(computePublicPrice(20, 5)).toBe(21);
    expect(computePublicPrice(40, 5)).toBe(42);
    expect(computePublicPrice(0.1, 5)).toBe(1);
  });

  it("sin comisión devuelve el techo del precio base", () => {
    expect(computePublicPrice(27, 0)).toBe(27);
    expect(computePublicPrice(27.5, 0)).toBe(28);
  });

  it("retorna null para precios inválidos", () => {
    expect(computePublicPrice(null, 5)).toBeNull();
    expect(computePublicPrice("abc", 5)).toBeNull();
    expect(computePublicPrice(-1, 5)).toBeNull();
  });

  it("usa el default si la comisión es inválida", () => {
    expect(computePublicPrice(27, "x")).toBe(30);
    expect(computePublicPrice(27, -5)).toBe(30);
  });
});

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
});

describe("computeUnitPrice", () => {
  it("infla el precio en modo per_product", () => {
    expect(computeUnitPrice(27, 5, "per_product")).toBe(29);
  });

  it("devuelve el precio base en modo order_service", () => {
    expect(computeUnitPrice(27, 5, "order_service")).toBe(27);
    expect(computeUnitPrice(27.5, 5, "order_service")).toBe(27.5);
  });

  it("retorna null para precios inválidos", () => {
    expect(computeUnitPrice(null, 5, "order_service")).toBeNull();
    expect(computeUnitPrice("abc", 5, "per_product")).toBeNull();
  });
});

describe("normalizePricingMode", () => {
  it("acepta los modos válidos", () => {
    expect(normalizePricingMode("per_product")).toBe("per_product");
    expect(normalizePricingMode("order_service")).toBe("order_service");
  });

  it("cae al default con valores inválidos", () => {
    expect(normalizePricingMode("nope")).toBe("order_service");
    expect(normalizePricingMode(undefined)).toBe("order_service");
  });
});
