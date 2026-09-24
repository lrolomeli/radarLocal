export const SESSION_RESET_EVENT = "ecd:session-reset";

const SESSION_STORAGE_KEYS = ["ecd_cart", "ecd_location"];

export const resetSession = () => {
  SESSION_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  window.dispatchEvent(new Event(SESSION_RESET_EVENT));
};
