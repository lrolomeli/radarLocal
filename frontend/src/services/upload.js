export async function uploadFile(path, file, field = "image", extra = {}, method = "POST") {
  const form = new FormData();
  form.append(field, file);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== null) form.append(key, value);
  }
  const token = localStorage.getItem("ecd_token");
  const res = await fetch(`/api${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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
  const token = localStorage.getItem("ecd_token");
  const res = await fetch(`/api${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Error al subir los archivos");
  return data;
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
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
