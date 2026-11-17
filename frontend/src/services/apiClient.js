import { API_BASE_URL } from "../config.js";
import { superKeyStore, SUPER_KEY_INVALID_EVENT } from "./superKeyStore.js";

const TOKEN_KEY = "ecd_token";
const TOKEN_USER_KEY = "ecd_user";

class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_USER_KEY);
  },
  getUser: () => {
    try {
      return JSON.parse(localStorage.getItem(TOKEN_USER_KEY));
    } catch {
      return null;
    }
  },
  setUser: (user) => localStorage.setItem(TOKEN_USER_KEY, JSON.stringify(user)),
};

const request = async (method, path, body) => {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (!["GET", "HEAD"].includes(method) && path.startsWith("/_super")) {
    const superKey = superKeyStore.get();
    if (superKey) headers["X-Super-Key"] = superKey;
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Error de red. Intenta de nuevo.", 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (data?.code === "super_key_required" || data?.code === "super_key_invalid") {
      superKeyStore.clear();
      window.dispatchEvent(new Event(SUPER_KEY_INVALID_EVENT));
    }
    const message = data?.error || data?.message || "Algo salió mal";
    throw new ApiError(message, res.status, data?.code, data?.details);
  }
  return data;
};

export const apiClient = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  delete: (path) => request("DELETE", path),
};

export { ApiError };