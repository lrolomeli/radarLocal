import { apiClient } from "./apiClient.js";

export const securityService = {
  status: () => apiClient.get("/profile/security/status"),
  changePassword: (currentPassword, newPassword) =>
    apiClient.post("/profile/security/password", {
      current_password: currentPassword,
      new_password: newPassword,
    }),
  resendVerificationEmail: () => apiClient.post("/auth/resend-verification"),
  totpSetup: () => apiClient.post("/profile/security/totp/setup"),
  totpVerify: (totp) => apiClient.post("/profile/security/totp/verify", { totp }),
  totpDisable: (totp) => apiClient.post("/profile/security/totp/disable", { totp }),
  enableEmail: () => apiClient.post("/profile/security/email/enable"),
  sendEmailDisableCode: () => apiClient.post("/profile/security/email/disable/code"),
  disableEmail: (code) => apiClient.post("/profile/security/email/disable", { code }),
};
