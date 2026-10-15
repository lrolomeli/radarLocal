import { apiClient } from "./apiClient.js";

export const couponService = {
  mine: () => apiClient.get("/coupons/mine"),
  redeem: (code) => apiClient.post("/coupons/redeem", { code }),
};
