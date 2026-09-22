import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import sharp from "sharp";
import { ValidationError } from "../src/errors/AppError.js";

const _dirname = path.dirname(fileURLToPath(import.meta.url));

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(_dirname, "../../frontend/public");

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const IMAGE_MIME_TYPES = new Set([
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/avif",
]);

const IMAGE_PRESETS = {
  productos: { width: 1200, height: 1200 },
  logo: { width: 512, height: 512 },
  banner: { width: 1920, height: 1080 },
};

const DEFAULT_PRESET = { width: 1200, height: 1200 };

const isImageMimetype = (mimetype) => IMAGE_MIME_TYPES.has(mimetype);

const imageFileFilter = (_req, file, cb) => {
  if (isImageMimetype(file.mimetype)) return cb(null, true);
  cb(new ValidationError("Formato no permitido. Usa JPG, PNG, WebP, GIF o AVIF."));
};

async function processImage(buffer, { width, height }) {
  try {
    return await sharp(buffer)
      .rotate()
      .resize({ width, height, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new ValidationError("No se pudo procesar la imagen. Usa JPG, PNG, WebP, GIF o AVIF.");
  }
}

async function saveImageFile(file, businessSlug, subDir = "productos") {
  const preset = IMAGE_PRESETS[subDir] || DEFAULT_PRESET;
  const buffer = await processImage(file.buffer, preset);
  const slug = businessSlug || "shared";
  const dir = path.join(UPLOADS_DIR, "images", slug, subDir);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${crypto.randomUUID()}.webp`;
  fs.writeFileSync(path.join(dir, filename), buffer);
  return `/images/${slug}/${subDir}/${filename}`;
}

export {
  saveImageFile,
  UPLOADS_DIR,
  UPLOADS_DIR as ASSETS_DIR,
  MAX_UPLOAD_BYTES,
  IMAGE_MIME_TYPES,
  IMAGE_PRESETS,
  isImageMimetype,
  imageFileFilter,
};
export default {
  saveImageFile,
  UPLOADS_DIR,
  ASSETS_DIR: UPLOADS_DIR,
  MAX_UPLOAD_BYTES,
  IMAGE_MIME_TYPES,
  IMAGE_PRESETS,
  isImageMimetype,
  imageFileFilter,
};
