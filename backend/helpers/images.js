import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

const _dirname = path.dirname(fileURLToPath(import.meta.url));

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(_dirname, "../../frontend/public");

const MIME_TO_EXT = {
  "image/webp": ".webp",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
};

function getExtension(mimeType, fallbackName) {
  if (mimeType && MIME_TO_EXT[mimeType]) return MIME_TO_EXT[mimeType];
  return path.extname(fallbackName) || ".webp";
}

async function saveImageFile(file, businessSlug, subDir = "productos") {
  const ext = getExtension(file.mimetype, file.originalname);
  const hash = crypto.randomUUID();
  const slug = businessSlug || "shared";
  const dir = path.join(UPLOADS_DIR, "images", slug, subDir);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${hash}${ext}`;
  fs.writeFileSync(path.join(dir, filename), file.buffer);
  return `/images/${slug}/${subDir}/${filename}`;
}

export { saveImageFile, UPLOADS_DIR, UPLOADS_DIR as ASSETS_DIR };
export default { saveImageFile, UPLOADS_DIR, ASSETS_DIR: UPLOADS_DIR };