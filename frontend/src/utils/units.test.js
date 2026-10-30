import { describe, expect, it } from "vitest";
import { FALLBACK_UNITS, findUnit, formatPrice, priceWithUnit, unitShort } from "./units.js";

describe("units", () => {
  it("encuentra una unidad personalizada antes que el fallback", () => {
    const units = [{ key: "docena", name: "Docena", short_label: "doc", step: 1, decimals: 0 }];
    expect(findUnit("docena", units)).toEqual(units[0]);
  });

  it("cae al fallback y luego a la primera unidad", () => {
    expect(findUnit("kg", []).short_label).toBe("kg");
    expect(findUnit("desconocida", [])).toEqual(FALLBACK_UNITS[0]);
  });

  it("formatea enteros sin decimales y valores inválidos con guion", () => {
    expect(formatPrice(12)).toContain("12");
    expect(formatPrice("12.5")).toContain("12.50");
    expect(formatPrice(null)).toBe("—");
    expect(formatPrice("no-es-numero")).toBe("—");
  });

  it("compone precio con unidad corta", () => {
    expect(priceWithUnit({ price: 20, unit_key: "kg" }, [])).toContain("/ kg");
    expect(unitShort("kg", [])).toBe("kg");
  });
});
