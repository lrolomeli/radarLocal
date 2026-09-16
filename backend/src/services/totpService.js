import { authenticator } from "otplib";
import QRCode from "qrcode";

authenticator.options = { window: 1 };

const issuer = () => process.env.APP_NAME || "Ay! Te Encargo Delivery";

function generateSecret() {
  return authenticator.generateSecret();
}

function keyUri(secret, label) {
  return authenticator.keyuri(label, issuer(), secret);
}

async function qrDataUrl(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl, { margin: 1, width: 240 });
}

function verify(token, secret) {
  if (!token || !secret) return false;
  const code = String(token).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return false;
  try {
    return authenticator.verify({ token: code, secret });
  } catch {
    return false;
  }
}

export { generateSecret, keyUri, qrDataUrl, verify, issuer };
export default { generateSecret, keyUri, qrDataUrl, verify };
