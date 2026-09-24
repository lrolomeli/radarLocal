import { isSuspended } from "../../src/services/suspension.js";

describe("isSuspended", () => {
  it("es falso sin suspensión", () => {
    expect(isSuspended(null)).toBe(false);
    expect(isSuspended({ suspended: false })).toBe(false);
    expect(isSuspended({ suspended: true })).toBe(false);
  });

  it("es verdadero si es permanente", () => {
    expect(isSuspended({ suspended: true, suspended_permanent: true })).toBe(true);
  });

  it("respeta la fecha de suspensión temporal", () => {
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    expect(isSuspended({ suspended: true, suspended_until: future })).toBe(true);
    expect(isSuspended({ suspended: true, suspended_until: past })).toBe(false);
  });
});
