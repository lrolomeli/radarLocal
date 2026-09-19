import {
  levelFromPoints,
  maxEarningsForLevel,
  commissionShare,
  MAX_EARNINGS_BY_LEVEL,
} from "../../helpers/driverReputation.js";

describe("levelFromPoints", () => {
  it("es 1 punto = 1 nivel", () => {
    expect(levelFromPoints(0)).toBe(0);
    expect(levelFromPoints(3)).toBe(3);
    expect(levelFromPoints(7)).toBe(7);
  });

  it("se topa en el nivel 11", () => {
    expect(levelFromPoints(11)).toBe(11);
    expect(levelFromPoints(50)).toBe(11);
  });

  it("nunca es negativo", () => {
    expect(levelFromPoints(-3)).toBe(0);
  });
});

describe("maxEarningsForLevel", () => {
  it("respeta la tabla por nivel", () => {
    expect(maxEarningsForLevel(0)).toBe(20);
    expect(maxEarningsForLevel(1)).toBe(30);
    expect(maxEarningsForLevel(2)).toBe(40);
    expect(maxEarningsForLevel(3)).toBe(50);
    expect(maxEarningsForLevel(4)).toBe(60);
    expect(maxEarningsForLevel(5)).toBe(70);
    expect(maxEarningsForLevel(6)).toBe(80);
    expect(maxEarningsForLevel(7)).toBe(90);
    expect(maxEarningsForLevel(8)).toBe(100);
    expect(maxEarningsForLevel(9)).toBe(120);
    expect(maxEarningsForLevel(10)).toBe(150);
    expect(maxEarningsForLevel(11)).toBe(Infinity);
  });

  it("tiene un límite definido para todos los niveles válidos", () => {
    for (let level = 0; level <= 11; level++) {
      expect(MAX_EARNINGS_BY_LEVEL[level]).toBeDefined();
    }
  });
});

describe("commissionShare", () => {
  it("calcula el porcentaje configurable", () => {
    expect(commissionShare(20, 50)).toBe(10);
    expect(commissionShare(20, 25)).toBe(5);
  });

  it("sin comisión o inválida devuelve 0", () => {
    expect(commissionShare(0, 50)).toBe(0);
    expect(commissionShare(null, 50)).toBe(0);
    expect(commissionShare(-5, 50)).toBe(0);
  });

  it("usa 50% por defecto si el share es inválido", () => {
    expect(commissionShare(20, "x")).toBe(10);
    expect(commissionShare(20, -1)).toBe(10);
  });
});
