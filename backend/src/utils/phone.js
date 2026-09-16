function normalizePhone(raw) {
  if (!raw) return null;
  return raw.replace(/\D/g, "");
}

function extractDigits(raw) {
  return (raw || "").replace(/\D/g, "");
}

export { normalizePhone, extractDigits };
export default { normalizePhone, extractDigits };