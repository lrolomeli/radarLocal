import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Pool } from "pg";

const _dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(_dirname, "../../.env"), quiet: true });

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const REQUIRED = ["SUPER_ADMIN_FIRST_NAME", "SUPER_ADMIN_PHONE", "SUPER_ADMIN_EMAIL", "SUPER_ADMIN_PASSWORD"];

const fail = (message) => {
  console.error(`Error: ${message}`);
  process.exitCode = 1;
};

const readConfig = () => {
  const missing = REQUIRED.filter((key) => !process.env[key] || !process.env[key].trim());
  if (missing.length) {
    fail(`faltan variables en .env: ${missing.join(", ")}`);
    return null;
  }

  const firstName = process.env.SUPER_ADMIN_FIRST_NAME.trim();
  const lastName = (process.env.SUPER_ADMIN_LAST_NAME || "").trim();
  const phone = process.env.SUPER_ADMIN_PHONE.replace(/\D/g, "");
  const email = process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  if (!/^\d{10}$/.test(phone)) {
    fail("SUPER_ADMIN_PHONE debe tener 10 dígitos");
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("SUPER_ADMIN_EMAIL no es un email válido");
    return null;
  }
  if (password.length < 6) {
    fail("SUPER_ADMIN_PASSWORD debe tener al menos 6 caracteres");
    return null;
  }

  return { firstName, lastName, phone, email, password };
};

const run = async () => {
  const config = readConfig();
  if (!config) return;

  const { rows } = await pool.query(
    "SELECT uid, email, phone FROM public.users WHERE phone = $1 OR email = $2 LIMIT 1",
    [config.phone, config.email]
  );

  if (rows.length) {
    const user = rows[0];
    const match = user.phone === config.phone ? "ese teléfono" : "ese email";
    console.warn(`WARN: ya existe un usuario con ${match} (${user.email || user.phone}). No se crea nada.`);
    return;
  }

  const uid = `local_${crypto.randomBytes(16).toString("hex")}`;
  const passwordHash = await bcrypt.hash(config.password, 10);

  await pool.query(
    `INSERT INTO public.users
       (uid, phone, email, password_hash, first_name, last_name, phone_verified, email_verified, is_super_admin)
     VALUES ($1, $2, $3, $4, $5, $6, true, true, true)`,
    [uid, config.phone, config.email, passwordHash, config.firstName, config.lastName]
  );

  const name = `${config.firstName} ${config.lastName}`.trim();
  console.log(`Super admin creado: ${name} <${config.email}> (${config.phone})`);
  console.log("Inicia sesión con teléfono + contraseña y configura el TOTP en /cuenta/seguridad.");
};

run()
  .catch((err) => {
    console.error("Error:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
