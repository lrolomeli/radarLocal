import { describe, expect, it } from "vitest";
import {
  formatCount,
  marketCategoryLabel,
  rankLabel,
  relativeDate,
  todayInputValue,
} from "./market.js";

describe("market utils", () => {
  it("traduce categorías y rangos", () => {
    expect(marketCategoryLabel("bebidas")).toBe("Bebidas");
    expect(marketCategoryLabel("no-existe")).toBeNull();
    expect(rankLabel("gallo")).toBe("Gallo");
    expect(rankLabel("no-existe")).toBeNull();
  });

  it("formatea fechas relativas", () => {
    expect(relativeDate(new Date().toISOString())).toBe("hace un momento");
    expect(relativeDate(new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())).toBe("hace 2 h");
    expect(relativeDate(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())).toBe(
      "hace 3 d"
    );
    expect(relativeDate(null)).toBe("");
    expect(relativeDate("no-es-fecha")).toBe("");
  });

  it("genera la fecha de hoy para el input", () => {
    expect(todayInputValue()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("formatea conteos", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(1234)).toContain("1");
    expect(formatCount(1234)).toContain("234");
  });
});
