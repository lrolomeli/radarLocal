export async function lookupCp(cp) {
  const url = `https://cp.terio.dev/v1/codigos-postales/${cp}`;
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) return { data: { postcodes: [] } };
    throw new Error("Error al consultar el código postal");
  }
  const json = await res.json();
  const postcodes = (json.datos || []).map((d) => ({
    d_asenta: d.asentamiento,
    d_tipo_asenta: d.tipo_asentamiento,
    d_mnpio: d.municipio,
    d_estado: d.estado,
    d_ciudad: d.ciudad,
    d_cp: d.codigo_postal,
  }));
  return { data: { postcodes } };
}