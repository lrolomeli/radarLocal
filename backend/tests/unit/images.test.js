import fs from "fs";
import path from "path";
import sharp from "sharp";
import { saveImageFile, removeImageFile, UPLOADS_DIR, IMAGE_PRESETS } from "../../helpers/images.js";

const makeImage = (width, height, format = "png") =>
  sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } },
  })
    [format]()
    .toBuffer();

const asFile = (buffer, mimetype = "image/png") => ({
  buffer,
  mimetype,
  originalname: "test.png",
});

const createdDirs = new Set();

const savedPath = (url) => path.join(UPLOADS_DIR, url.replace(/^\/images\//, "images/"));

const cleanup = () => {
  for (const dir of createdDirs) fs.rmSync(dir, { recursive: true, force: true });
  createdDirs.clear();
};

afterEach(cleanup);

describe("saveImageFile", () => {
  it("redimensiona una foto de producto grande y la guarda como webp", async () => {
    const buffer = await makeImage(3000, 2000);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "productos");
    createdDirs.add(path.dirname(savedPath(url)));

    expect(url).toMatch(/^\/images\/mi-negocio\/productos\/[a-f0-9-]+\.webp$/);
    const meta = await sharp(savedPath(url)).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBeLessThanOrEqual(IMAGE_PRESETS.productos.width);
    expect(meta.height).toBeLessThanOrEqual(IMAGE_PRESETS.productos.height);
  });

  it("limita el logo a 512px", async () => {
    const buffer = await makeImage(1600, 900);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "logo");
    createdDirs.add(path.dirname(savedPath(url)));

    const meta = await sharp(savedPath(url)).metadata();
    expect(meta.width).toBeLessThanOrEqual(IMAGE_PRESETS.logo.width);
    expect(meta.height).toBeLessThanOrEqual(IMAGE_PRESETS.logo.height);
  });

  it("limita el banner a 1920x1080", async () => {
    const buffer = await makeImage(4000, 3000);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "banner");
    createdDirs.add(path.dirname(savedPath(url)));

    const meta = await sharp(savedPath(url)).metadata();
    expect(meta.width).toBeLessThanOrEqual(IMAGE_PRESETS.banner.width);
    expect(meta.height).toBeLessThanOrEqual(IMAGE_PRESETS.banner.height);
  });

  it("limita las páginas del menú a 1600x2400", async () => {
    const buffer = await makeImage(3000, 5000);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "menu");
    createdDirs.add(path.dirname(savedPath(url)));

    expect(url).toMatch(/^\/images\/mi-negocio\/menu\/[a-f0-9-]+\.webp$/);
    const meta = await sharp(savedPath(url)).metadata();
    expect(meta.width).toBeLessThanOrEqual(IMAGE_PRESETS.menu.width);
    expect(meta.height).toBeLessThanOrEqual(IMAGE_PRESETS.menu.height);
  });

  it("no agranda imágenes pequeñas", async () => {
    const buffer = await makeImage(80, 60);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "productos");
    createdDirs.add(path.dirname(savedPath(url)));

    const meta = await sharp(savedPath(url)).metadata();
    expect(meta.width).toBe(80);
    expect(meta.height).toBe(60);
  });

  it("rechaza buffers que no son imagen con error de validación", async () => {
    const file = asFile(Buffer.from("esto no es una imagen"), "text/plain");
    await expect(saveImageFile(file, "mi-negocio", "productos")).rejects.toMatchObject({
      status: 400,
    });
  });

  it("elimina la imagen y rechaza rutas fuera de /images", async () => {
    const buffer = await makeImage(120, 90);
    const url = await saveImageFile(asFile(buffer), "mi-negocio", "menu");
    createdDirs.add(path.dirname(savedPath(url)));

    expect(fs.existsSync(savedPath(url))).toBe(true);
    expect(removeImageFile(url)).toBe(true);
    expect(fs.existsSync(savedPath(url))).toBe(false);

    expect(removeImageFile("/images/../fuera.webp")).toBe(false);
    expect(removeImageFile("/images/")).toBe(false);
    expect(removeImageFile(null)).toBe(false);
  });
});
