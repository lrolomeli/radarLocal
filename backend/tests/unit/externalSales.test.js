import { describe, expect, it } from "@jest/globals";
import { normalizePayload } from "../../src/services/externalSalesService.js";

describe("ventas externas · validación", () => {
  it("normaliza una venta válida", () => {
    const payload = normalizePayload({
      sale_date: "2026-10-30",
      amount: "250.50",
      cost: "100",
      channel: "whatsapp",
      customer_name: "Ana",
    });
    expect(payload.sale_date).toBe("2026-10-30");
    expect(payload.amount).toBe(250.5);
    expect(payload.cost).toBe(100);
    expect(payload.channel).toBe("whatsapp");
    expect(payload.customer_name).toBe("Ana");
  });

  it("acepta fecha dd/mm/aaaa", () => {
    const payload = normalizePayload({ sale_date: "05/11/2026", amount: 100 });
    expect(payload.sale_date).toBe("2026-11-05");
  });

  it("rechaza monto cero o negativo", () => {
    expect(() => normalizePayload({ sale_date: "2026-10-30", amount: 0 })).toThrow(
      "El monto debe ser mayor a 0"
    );
  });

  it("rechaza fecha inválida", () => {
    expect(() => normalizePayload({ sale_date: "no-es-fecha", amount: 10 })).toThrow(
      "La fecha es requerida"
    );
  });

  it("rechaza canal desconocido", () => {
    expect(() =>
      normalizePayload({ sale_date: "2026-10-30", amount: 10, channel: "paloma" })
    ).toThrow("El canal debe ser uno de");
  });
});
