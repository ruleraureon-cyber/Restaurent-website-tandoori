/* Creates (or promotes) an administrator.  npm run admin:create -- admin@yourco.com 'a-long-password' [super_admin] */
import bcrypt from "bcryptjs";
import { pool } from "../src/lib/db";

async function main() {
  const [email, password, roleArg] = process.argv.slice(2);
  const role = roleArg === "super_admin" ? "super_admin" : "admin";
  if (!email || !password || password.length < 12) throw new Error("Usage: admin:create <email> <password (12+ chars)> [super_admin]");
  const hash = await bcrypt.hash(password, 12);
  await pool().query(
    `INSERT INTO users (email, password_hash, role, display_name, email_verified_at) VALUES (lower($1), $2, $3, 'Administrator', now())
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, status = 'active'`, [email, hash, role]);
  await pool().query(`INSERT INTO audit_logs (actor_role, action, target_type, target_id) VALUES ('cli', 'admin.create', 'user', lower($1))`, [email]);
  console.log(`${role} ready: ${email.toLowerCase()}`);
}
main().then(() => pool().end()).catch((e) => { console.error(e.message); process.exit(1); });
