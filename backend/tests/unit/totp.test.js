import { authenticator } from "otplib";
import totpService from "../../src/services/totpService.js";

describe("totpService", () => {
  it("genera un secreto base32 usable", () => {
    const secret = totpService.generateSecret();
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
  });

  it("construye una URI otpauth con el emisor", () => {
    const uri = totpService.keyUri("ABCDEFGHIJKLMNOP", "ana@test.mx");
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(decodeURIComponent(uri)).toContain("ana@test.mx");
    expect(decodeURIComponent(uri)).toContain("Ay! Te Encargo Delivery (test)");
  });

  it("acepta un código válido y rechaza inválidos", () => {
    const secret = totpService.generateSecret();
    const code = authenticator.generate(secret);
    expect(totpService.verify(code, secret)).toBe(true);
    expect(totpService.verify("000000", secret)).toBe(false);
  });

  it("rechaza formatos inválidos sin lanzar", () => {
    const secret = totpService.generateSecret();
    expect(totpService.verify("abc", secret)).toBe(false);
    expect(totpService.verify("12345", secret)).toBe(false);
    expect(totpService.verify("", secret)).toBe(false);
    expect(totpService.verify(null, null)).toBe(false);
  });

  it("acepta códigos con espacios", () => {
    const secret = totpService.generateSecret();
    const code = authenticator.generate(secret);
    const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
    expect(totpService.verify(spaced, secret)).toBe(true);
  });

  it("genera un QR como data URL", async () => {
    const qr = await totpService.qrDataUrl(totpService.keyUri("ABCDEFGHIJKLMNOP", "a@b.mx"));
    expect(qr.startsWith("data:image/png;base64,")).toBe(true);
  });
});
