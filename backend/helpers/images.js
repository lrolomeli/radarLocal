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
  menu: { width: 1600, height: 2400 },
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

function removeImageFile(url) {
  if (typeof url !== "string" || !url.startsWith("/images/")) return false;
  const imagesRoot = path.resolve(UPLOADS_DIR, "images");
  const target = path.resolve(imagesRoot, url.slice("/images/".length));
  if (target === imagesRoot || !target.startsWith(`${imagesRoot}${path.sep}`)) return false;
  fs.rmSync(target, { force: true });
  return true;
}

export {
  saveImageFile,
  removeImageFile,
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
  removeImageFile,
  UPLOADS_DIR,
  ASSETS_DIR: UPLOADS_DIR,
  MAX_UPLOAD_BYTES,
  IMAGE_MIME_TYPES,
  IMAGE_PRESETS,
  isImageMimetype,
  imageFileFilter,
};
