const SUPER_KEY_STORAGE_KEY = "ecd_super_key";

export const SUPER_KEY_INVALID_EVENT = "ecd:super-key-invalid";

export const superKeyStore = {
  get: () => localStorage.getItem(SUPER_KEY_STORAGE_KEY),
  set: (key) => localStorage.setItem(SUPER_KEY_STORAGE_KEY, key),
  clear: () => localStorage.removeItem(SUPER_KEY_STORAGE_KEY),
};

export default superKeyStore;
