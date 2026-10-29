import {
  DRIVER_POINT_PENALTIES,
  clampDriverLevel,
  commissionShare,
  deliveryMinutes,
  deliveryPoints,
  deliverySpeedFactor,
  levelFromPoints,
  levelProgress,
  nextLevelPoints,
  pointsForLevel,
} from "../../helpers/driverReputation.js";

describe("puntos de nivel", () => {
  it("calcula el umbral acumulado 20n + 2n²", () => {
    expect(pointsForLevel(0)).toBe(0);
    expect(pointsForLevel(1)).toBe(22);
    expect(pointsForLevel(2)).toBe(48);
    expect(pointsForLevel(5)).toBe(150);
    expect(pointsForLevel(10)).toBe(400);
    expect(pointsForLevel(50)).toBe(6000);
    expect(pointsForLevel(150)).toBe(48000);
  });

  it("deriva el nivel desde los puntos", () => {
    expect(levelFromPoints(0)).toBe(0);
    expect(levelFromPoints(21)).toBe(0);
    expect(levelFromPoints(22)).toBe(1);
    expect(levelFromPoints(47)).toBe(1);
    expect(levelFromPoints(48)).toBe(2);
    expect(levelFromPoints(48000)).toBe(150);
  });

  it("calcula el progreso al siguiente nivel", () => {
    expect(levelProgress(30)).toEqual({
      level: 1,
      levelPoints: 30,
      levelFloorPoints: 22,
      nextLevelPoints: 48,
      pointsToNextLevel: 18,
    });
  });

  it("no expone siguiente nivel en el tope", () => {
    expect(nextLevelPoints(150)).toBeNull();
    expect(levelProgress(48000).pointsToNextLevel).toBeNull();
  });

  it("respeta el tope de nivel", () => {
    expect(clampDriverLevel(151)).toBe(150);
    expect(clampDriverLevel(-1)).toBe(0);
  });
});

describe("puntos por entrega", () => {
  it("aplica factor de velocidad", () => {
    expect(deliverySpeedFactor(10)).toBe(1.5);
    expect(deliverySpeedFactor(30)).toBe(1.25);
    expect(deliverySpeedFactor(45)).toBe(1);
    expect(deliverySpeedFactor(60)).toBe(0.75);
    expect(deliverySpeedFactor(90)).toBe(0.5);
  });

  it("multiplica estrellas por velocidad", () => {
    expect(deliveryPoints({ stars: 5, minutes: 10 })).toBe(30);
    expect(deliveryPoints({ stars: 5, minutes: 30 })).toBe(25);
    expect(deliveryPoints({ stars: 4, minutes: 45 })).toBe(16);
    expect(deliveryPoints({ stars: 1, minutes: 90 })).toBe(2);
  });

  it("usa 5 estrellas si no hay calificación", () => {
    expect(deliveryPoints({ minutes: 10 })).toBe(30);
  });

  it("calcula minutos desde aceptación hasta entrega", () => {
    expect(
      deliveryMinutes({
        accepted_at: "2026-01-01T10:00:00Z",
        delivered_at: "2026-01-01T10:25:00Z",
      })
    ).toBe(25);
  });

  it("define penalizaciones de nivel", () => {
    expect(DRIVER_POINT_PENALTIES.rejection).toBe(20);
    expect(DRIVER_POINT_PENALTIES.stalled).toBe(20);
    expect(DRIVER_POINT_PENALTIES.failedReturn).toBe(40);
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
