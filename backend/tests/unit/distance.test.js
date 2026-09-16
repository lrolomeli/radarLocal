import { haversine } from "../../helpers/distance.js";

describe("haversine", () => {
  it("devuelve 0 para el mismo punto", () => {
    expect(haversine(20.6597, -103.3496, 20.6597, -103.3496)).toBeCloseTo(0, 6);
  });

  it("calcula ~11.3 km entre Guadalajara centro y Zapopan", () => {
    expect(haversine(20.6597, -103.3496, 20.75, -103.4)).toBeCloseTo(11.33, 1);
  });

  it("calcula distancias cortas con precisión", () => {
    const km = haversine(20.6597, -103.3496, 20.665, -103.355);
    expect(km).toBeGreaterThan(0.7);
    expect(km).toBeLessThan(0.9);
  });

  it("es simétrica", () => {
    const a = haversine(20.6597, -103.3496, 20.75, -103.4);
    const b = haversine(20.75, -103.4, 20.6597, -103.3496);
    expect(a).toBeCloseTo(b, 10);
  });
});
