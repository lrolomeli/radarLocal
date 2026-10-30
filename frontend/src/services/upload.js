import { superKeyStore } from "./superKeyStore.js";

const authHeaders = (path) => {
  const token = localStorage.getItem("ecd_token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (path.startsWith("/_super")) {
    const superKey = superKeyStore.get();
    if (superKey) headers["X-Super-Key"] = superKey;
  }
  return headers;
};

export async function uploadFile(path, file, field = "image", extra = {}, method = "POST") {
  const form = new FormData();
  form.append(field, file);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== null) form.append(key, value);
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: authHeaders(path),
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Error al subir el archivo");
  return data;
}

export async function uploadFiles(path, files, field = "files", extra = {}, method = "POST") {
  const form = new FormData();
  for (const file of files) form.append(field, file);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== null) form.append(key, value);
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: authHeaders(path),
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Error al subir los archivos");
  return data;
}

const imageExtension = (blob, url) => {
  const subtype = String(blob?.type || "").split("/")[1]?.split("+")[0];
  if (subtype === "jpeg") return "jpg";
  if (subtype) return subtype;
  const match = String(url || "").match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  return match ? match[1].toLowerCase() : "webp";
};

const safeFilename = (value) =>
  String(value || "imagen")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "imagen";

const withoutImageExtension = (value) =>
  safeFilename(value).replace(/\.(webp|jpe?g|png|gif|avif)$/i, "");

const triggerBrowserDownload = (href, filename) => {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

const openImageInNewTab = (url) => {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export async function downloadImage(url, filename) {
  if (!url) throw new Error("No hay imagen para descargar");

  let blob;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("No se pudo descargar la imagen");
    blob = await res.blob();
  } catch {
    openImageInNewTab(url);
    return;
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const name = `${withoutImageExtension(filename)}.${imageExtension(blob, url)}`;
    triggerBrowserDownload(objectUrl, name);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function downloadFile(path, filename) {
  const token = localStorage.getItem("ecd_token");
  const res = await fetch(`/api${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || "No se pudo descargar el archivo");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  try {
    triggerBrowserDownload(url, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
