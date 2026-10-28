import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { Pool } from "pg";

const _dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(_dirname, "../../.env"), quiet: true });

const identifier = process.argv[2];
const revoke = process.argv.includes("--revoke");
const resetTotp = process.argv.includes("--reset-totp");
const explicitGrant = process.argv.includes("--grant");

if (!identifier) {
  console.error(
    "Usage: node scripts/make-super-admin.js <phone|email|uid> [--revoke|--grant] [--reset-totp]"
  );
  process.exit(1);
}

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const run = async () => {
  try {
    const isEmail = identifier.includes("@");
    const digits = identifier.replace(/\D/g, "");
    const { rows } = await pool.query(
      `SELECT uid, email, phone, first_name, last_name, is_super_admin
       FROM public.users
       WHERE uid = $1 OR email = $2 OR (phone = $3 AND $3 <> '')
       LIMIT 1`,
      [identifier, isEmail ? identifier.toLowerCase().trim() : "", digits.length === 10 ? digits : ""]
    );

    if (!rows.length) {
      console.error(`No user found for "${identifier}". Register the user first, then run this script.`);
      process.exit(1);
    }

    const user = rows[0];
    const name = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.uid;

    if (resetTotp) {
      await pool.query(
        "UPDATE public.users SET totp_secret = NULL, totp_enabled = false WHERE uid = $1",
        [user.uid]
      );
      console.log(`Reset TOTP for ${name} <${user.email || user.phone}>`);
    }

    const shouldChangeRole = revoke || explicitGrant || !resetTotp;
    if (shouldChangeRole) {
      const value = !revoke;
      await pool.query("UPDATE public.users SET is_super_admin = $1 WHERE uid = $2", [
        value,
        user.uid,
      ]);
      console.log(
        `${revoke ? "Revoked" : "Granted"} super admin for ${name} <${user.email || user.phone}>`
      );
    }
  } catch (err) {
    console.error("Error:", err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
};

run();