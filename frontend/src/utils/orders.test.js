import { describe, expect, it } from "vitest";
import { ACTIVE_ORDER_STATUSES, isActiveOrder } from "./orders.js";

describe("orders utils", () => {
  it("considera activos los estados en curso", () => {
    expect(ACTIVE_ORDER_STATUSES).toContain("pending");
    expect(isActiveOrder({ status: "on_the_way" })).toBe(true);
  });

  it("considera cerrados los estados finales", () => {
    expect(isActiveOrder({ status: "delivered" })).toBe(false);
    expect(isActiveOrder(null)).toBe(false);
  });
});
