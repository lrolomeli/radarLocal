import { describe, expect, it } from "@jest/globals";
import {
  normalizeName,
  coreName,
  roundCoord,
  isValidCoord,
  buildPlaceKey,
  geohashEncode,
} from "../../helpers/places.js";

describe("places helpers", () => {
  it("normaliza nombres sin acentos ni signos", () => {
    expect(normalizeName("  Taquería  El  Toro!! ")).toBe("taqueria el toro");
    expect(normalizeName("Café Ñoño")).toBe("cafe nono");
    expect(normalizeName("")).toBe("");
  });

  it("quita palabras genéricas al final", () => {
    expect(coreName("El Toro Taquería")).toBe("el toro");
    expect(coreName("Taquería El Toro")).toBe("taqueria el toro");
    expect(coreName("Taquería")).toBe("taqueria");
  });

  it("redondea y valida coordenadas", () => {
    expect(roundCoord(20.65971234)).toBe(20.6597);
    expect(roundCoord("abc")).toBeNull();
    expect(isValidCoord(20.6, -103.3)).toBe(true);
    expect(isValidCoord(200, -103.3)).toBe(false);
  });

  it("construye una place key estable", () => {
    expect(buildPlaceKey("El Toro", 20.6597123, -103.3496123)).toBe(
      "el toro|20.6597|-103.3496"
    );
    expect(buildPlaceKey("", 20.6, -103.3)).toBeNull();
  });

  it("genera geohash con precisión y separa lugares lejanos", () => {
    const guadalajara = geohashEncode(20.6597, -103.3496, 7);
    const far = geohashEncode(21.5, -104.5, 7);
    expect(guadalajara).toHaveLength(7);
    expect(guadalajara).toMatch(/^[0-9bcdefghjkmnpqrstuvwxyz]+$/);
    expect(far).toHaveLength(7);
    expect(guadalajara).not.toBe(far);
    expect(geohashEncode(20.6597, -103.3496, 7)).toBe(guadalajara);
  });
});
