import { describe, expect, it } from "@jest/globals";
import {
  MARKET_CATEGORIES,
  isValidMarketCategory,
  isValidPurchasedAt,
  normalizeProductName,
} from "../../helpers/market.js";

describe("market helpers", () => {
  it("normaliza el nombre del producto", () => {
    expect(normalizeProductName("  Coca-Cola  600 ml ")).toBe("coca cola 600 ml");
    expect(normalizeProductName("Café Ñoño")).toBe("cafe nono");
    expect(normalizeProductName("")).toBe("");
  });

  it("valida categorías", () => {
    expect(MARKET_CATEGORIES).toHaveLength(10);
    expect(isValidMarketCategory("bebidas")).toBe(true);
    expect(isValidMarketCategory("")).toBe(true);
    expect(isValidMarketCategory(null)).toBe(true);
    expect(isValidMarketCategory("no-existe")).toBe(false);
  });

  it("valida la fecha de compra", () => {
    expect(isValidPurchasedAt(null)).toBe(true);
    expect(isValidPurchasedAt("no-es-fecha")).toBe(false);
    expect(isValidPurchasedAt(new Date())).toBe(true);
    expect(isValidPurchasedAt(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000))).toBe(true);
    expect(isValidPurchasedAt(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))).toBe(false);
    expect(isValidPurchasedAt(new Date(Date.now() - 400 * 24 * 60 * 60 * 1000))).toBe(false);
  });
});
