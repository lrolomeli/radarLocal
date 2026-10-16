import { beforeAll, beforeEach, describe, expect, it } from "@jest/globals";

let links;

beforeAll(async () => {
  links = await import("../../helpers/appLinks.js");
});

const order = { id: 42, business_id: 7 };

describe("appLinks", () => {
  beforeEach(() => {
    process.env.APP_URL = "https://delivery.aytencargo.com";
  });

  it("construye el enlace del pedido para el cliente", () => {
    expect(links.customerOrderLink(order)).toBe("https://delivery.aytencargo.com/mis-ordenes/42");
  });

  it("construye el enlace del pedido para admin de negocio", () => {
    expect(links.adminOrdersLink(order)).toBe(
      "https://delivery.aytencargo.com/admin/7/ordenes?order=42"
    );
  });

  it("construye el enlace del pedido para super admin", () => {
    expect(links.superOrdersLink(order)).toBe(
      "https://delivery.aytencargo.com/super/ordenes?order=42"
    );
  });

  it("selecciona el enlace de pedido según el rol del staff", () => {
    expect(links.staffOrderLink(order, "business")).toBe(links.adminOrdersLink(order));
    expect(links.staffOrderLink(order, "super")).toBe(links.superOrdersLink(order));
  });

  it("codifica el teléfono en el enlace de solicitudes de repartidor", () => {
    expect(links.superDriverRequestsLink({ phone: "3312345678" })).toBe(
      "https://delivery.aytencargo.com/super/usuarios?view=requests&q=3312345678"
    );
  });

  it("usa el correo cuando no hay teléfono", () => {
    expect(links.superDriverRequestsLink({ email: "a+b@example.com" })).toBe(
      "https://delivery.aytencargo.com/super/usuarios?view=requests&q=a%2Bb%40example.com"
    );
  });

  it("construye el enlace de usuario del super admin por teléfono", () => {
    expect(links.superCustomerLink({ phone: "3312345678" })).toBe(
      "https://delivery.aytencargo.com/super/usuarios?q=3312345678"
    );
  });

  it("construye el enlace de usuario del super admin por correo", () => {
    expect(links.superCustomerLink({ email: "a+b@example.com" })).toBe(
      "https://delivery.aytencargo.com/super/usuarios?q=a%2Bb%40example.com"
    );
  });

  it("normaliza el APP_URL con barra final", () => {
    process.env.APP_URL = "https://delivery.aytencargo.com/";
    expect(links.driverAvailableLink()).toBe(
      "https://delivery.aytencargo.com/repartidor/disponibles"
    );
  });
});
