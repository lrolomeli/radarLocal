import { driverTrainingLink } from "../../helpers/whatsapp.js";

describe("driverTrainingLink", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it("usa DRIVER_WHATSAPP_LINK y añade el texto", () => {
    process.env.DRIVER_WHATSAPP_LINK = "https://wa.me/5213300000000";
    delete process.env.DRIVER_WHATSAPP_PHONE;
    const url = driverTrainingLink({ first_name: "Ana", last_name: "López", phone: "3312345678" });
    expect(url.startsWith("https://wa.me/5213300000000?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Ana López");
    expect(decodeURIComponent(url)).toContain("3312345678");
  });

  it("respeta links con query existente", () => {
    process.env.DRIVER_WHATSAPP_LINK = "https://wa.me/5213300000000?foo=bar";
    const url = driverTrainingLink({ first_name: "Ana" });
    expect(url).toContain("?foo=bar&text=");
  });

  it("cae a DRIVER_WHATSAPP_PHONE cuando no hay link", () => {
    delete process.env.DRIVER_WHATSAPP_LINK;
    process.env.DRIVER_WHATSAPP_PHONE = "+52 133 0000 0000";
    const url = driverTrainingLink({ first_name: "Beto" });
    expect(url.startsWith("https://wa.me/5213300000000?text=")).toBe(true);
  });

  it("funciona sin nombre ni teléfono", () => {
    process.env.DRIVER_WHATSAPP_LINK = "https://wa.me/5213300000000";
    expect(decodeURIComponent(driverTrainingLink())).toContain("un cliente");
  });
});
