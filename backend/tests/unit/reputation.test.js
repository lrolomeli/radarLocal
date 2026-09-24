import {
  reputationLevel,
  reputationLimit,
  reputationProgress,
  levelThreshold,
  REPUTATION_DEFAULTS,
} from "../../helpers/reputation.js";

describe("levelThreshold", () => {
  it("crece geométricamente desde 25 (25, 50, 100, 200, 400...)", () => {
    expect(levelThreshold(0)).toBe(0);
    expect(levelThreshold(1)).toBe(25);
    expect(levelThreshold(2)).toBe(50);
    expect(levelThreshold(3)).toBe(100);
    expect(levelThreshold(4)).toBe(200);
    expect(levelThreshold(5)).toBe(400);
  });

  it("respeta la config", () => {
    const config = { basePoints: 10, growthFactor: 3 };
    expect(levelThreshold(1, config)).toBe(10);
    expect(levelThreshold(2, config)).toBe(30);
    expect(levelThreshold(3, config)).toBe(90);
  });
});

describe("reputationLevel", () => {
  it("es 0 antes del primer umbral (25)", () => {
    expect(reputationLevel(0)).toBe(0);
    expect(reputationLevel(24)).toBe(0);
  });

  it("sube según los umbrales acumulados, sin tope", () => {
    expect(reputationLevel(25)).toBe(1);
    expect(reputationLevel(49)).toBe(1);
    expect(reputationLevel(50)).toBe(2);
    expect(reputationLevel(99)).toBe(2);
    expect(reputationLevel(100)).toBe(3);
    expect(reputationLevel(200)).toBe(4);
    expect(reputationLevel(400)).toBe(5);
    expect(reputationLevel(800)).toBe(6);
  });

  it("usa la config", () => {
    expect(reputationLevel(150, { ...REPUTATION_DEFAULTS, basePoints: 50 })).toBe(2);
    expect(reputationLevel(100, { basePoints: 10, growthFactor: 3 })).toBe(3);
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
  it("calcula el piso del nivel y los puntos para el siguiente", () => {
    expect(reputationProgress(0)).toEqual({
      level: 0,
      levelFloor: 0,
      nextLevelPoints: 25,
      pointsToNextLevel: 25,
    });
    expect(reputationProgress(10)).toEqual({
      level: 0,
      levelFloor: 0,
      nextLevelPoints: 25,
      pointsToNextLevel: 15,
    });
    expect(reputationProgress(25)).toEqual({
      level: 1,
      levelFloor: 25,
      nextLevelPoints: 50,
      pointsToNextLevel: 25,
    });
    expect(reputationProgress(40)).toEqual({
      level: 1,
      levelFloor: 25,
      nextLevelPoints: 50,
      pointsToNextLevel: 10,
    });
    expect(reputationProgress(100)).toEqual({
      level: 3,
      levelFloor: 100,
      nextLevelPoints: 200,
      pointsToNextLevel: 100,
    });
  });

  it("usa la config y trata puntos negativos como 0", () => {
    expect(reputationProgress(120, { basePoints: 50, growthFactor: 2 })).toEqual({
      level: 2,
      levelFloor: 100,
      nextLevelPoints: 200,
      pointsToNextLevel: 80,
    });
    expect(reputationProgress(-10)).toEqual({
      level: 0,
      levelFloor: 0,
      nextLevelPoints: 25,
      pointsToNextLevel: 25,
    });
  });
});
