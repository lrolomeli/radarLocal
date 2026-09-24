import {
  reputationLevel,
  reputationLimit,
  reputationProgress,
  REPUTATION_DEFAULTS,
} from "../../helpers/reputation.js";

describe("reputationLevel", () => {
  it("es 0 antes de los primeros 100 puntos", () => {
    expect(reputationLevel(0)).toBe(0);
    expect(reputationLevel(99)).toBe(0);
  });

  it("sube 1 por cada 100 puntos, sin tope", () => {
    expect(reputationLevel(100)).toBe(1);
    expect(reputationLevel(199)).toBe(1);
    expect(reputationLevel(200)).toBe(2);
    expect(reputationLevel(1234)).toBe(12);
  });

  it("usa la config", () => {
    expect(reputationLevel(150, { ...REPUTATION_DEFAULTS, pointsPerLevel: 50 })).toBe(3);
  });
});

describe("reputationLimit", () => {
  it("aplica el ejemplo del flujo: nivel 0 → 125, nivel 2 → 200", () => {
    expect(reputationLimit(0)).toBe(125);
    expect(reputationLimit(1)).toBe(150);
    expect(reputationLimit(2)).toBe(200);
    expect(reputationLimit(3)).toBe(275);
  });

  it("nunca supera el tope de 1000", () => {
    expect(reputationLimit(5)).toBe(500);
    expect(reputationLimit(10)).toBe(1000);
    expect(reputationLimit(50)).toBe(1000);
  });

  it("crece con el nivel y respeta la config", () => {
    const config = {
      baseLimit: 100,
      limitStep: 10,
      maxOrder: 500,
    };
    expect(reputationLimit(0, config)).toBe(100);
    expect(reputationLimit(2, config)).toBe(130);
    expect(reputationLimit(50, config)).toBe(500);
  });
});

describe("reputationProgress", () => {
  it("calcula los puntos que faltan para el siguiente nivel", () => {
    expect(reputationProgress(0)).toEqual({
      perLevel: 100,
      nextLevelPoints: 100,
      pointsToNextLevel: 100,
    });
    expect(reputationProgress(40)).toEqual({
      perLevel: 100,
      nextLevelPoints: 100,
      pointsToNextLevel: 60,
    });
    expect(reputationProgress(100)).toEqual({
      perLevel: 100,
      nextLevelPoints: 200,
      pointsToNextLevel: 100,
    });
    expect(reputationProgress(150)).toEqual({
      perLevel: 100,
      nextLevelPoints: 200,
      pointsToNextLevel: 50,
    });
  });

  it("usa la config y trata puntos negativos como 0", () => {
    expect(reputationProgress(120, { ...REPUTATION_DEFAULTS, pointsPerLevel: 50 })).toEqual({
      perLevel: 50,
      nextLevelPoints: 150,
      pointsToNextLevel: 30,
    });
    expect(reputationProgress(-10)).toEqual({
      perLevel: 100,
      nextLevelPoints: 100,
      pointsToNextLevel: 100,
    });
  });
});
