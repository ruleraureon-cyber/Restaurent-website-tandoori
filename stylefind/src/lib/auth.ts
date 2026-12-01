/*
 * Email + password authentication with server-side sessions.
 * - bcrypt (cost 12) password hashes
 * - 256-bit random session token in an HttpOnly, SameSite=Lax, Secure (in prod) cookie;
 *   only its SHA-256 is stored, so a database leak does not leak live sessions
 * - account lockout after repeated failures
 * Supabase Auth can replace this module later: the rest of the app only uses getSession()/requireRole().
 */
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { one, q } from "./db";
import { randomToken, sha256 } from "./crypto";
import { env } from "./env";

export const SESSION_COOKIE = "sf_session";
const SESSION_DAYS = 14;
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;
let dummyHash: string | undefined;

export type Role = "customer" | "merchant" | "admin" | "super_admin";
export type SessionUser = { id: string; email: string; role: Role; displayName: string | null };

export async function hashPassword(pw: string) { return bcrypt.hash(pw, 12); }

export function passwordProblems(pw: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 200) return "Password is too long.";
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Use letters and at least one number.";
  return null;
}

export async function createUser(email: string, password: string, role: Role, displayName?: string) {
  const hash = await hashPassword(password);
  const row = await one<{ id: string }>(
    "INSERT INTO users (email, password_hash, role, display_name) VALUES ($1,$2,$3,$4) RETURNING id",
    [email.toLowerCase().trim(), hash, role, displayName ?? null],
  );
  return row!.id;
}

export async function verifyCredentials(email: string, password: string): Promise<{ ok: true; user: SessionUser } | { ok: false; reason: "invalid" | "locked" | "suspended" }> {
  const u = await one<{ id: string; email: string; role: Role; display_name: string | null; password_hash: string; status: string; locked_until: Date | null; failed_logins: number }>(
    "SELECT id, email, role, display_name, password_hash, status, locked_until, failed_logins FROM users WHERE email = $1", [email.toLowerCase().trim()]);
  if (!u) {
    dummyHash ??= await bcrypt.hash("timing-equaliser", 12);
    await bcrypt.compare(password, dummyHash); // equalise timing so unknown emails are not detectable
    return { ok: false, reason: "invalid" };
  }
  if (u.locked_until && u.locked_until > new Date()) return { ok: false, reason: "locked" };
  if (!(await bcrypt.compare(password, u.password_hash))) {
    const failed = u.failed_logins + 1;
    await q("UPDATE users SET failed_logins = $2::int, locked_until = CASE WHEN $2::int >= $3::int THEN now() + make_interval(mins => $4::int) ELSE locked_until END WHERE id = $1",
      [u.id, failed, MAX_FAILED, LOCK_MINUTES]);
    return { ok: false, reason: failed >= MAX_FAILED ? "locked" : "invalid" };
  }
  if (u.status !== "active") return { ok: false, reason: "suspended" };
  await q("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [u.id]);
  return { ok: true, user: { id: u.id, email: u.email, role: u.role, displayName: u.display_name } };
}

export async function startSession(userId: string) {
  const token = randomToken(32);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await q("INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES ($1,$2, now() + make_interval(days => $3), $4)",
    [sha256(token), userId, SESSION_DAYS, ua]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: env.appEnv === "production" || env.appEnv === "staging",
    path: "/", maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await q("DELETE FROM sessions WHERE token_hash = $1", [sha256(t)]);
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const t = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!t || t.length > 100) return null;
  const u = await one<{ id: string; email: string; role: Role; display_name: string | null }>(
    `SELECT u.id, u.email, u.role, u.display_name FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'active'`, [sha256(t)]);
  return u ? { id: u.id, email: u.email, role: u.role, displayName: u.display_name } : null;
}

export class AuthError extends Error {
  constructor(public status: 401 | 403, msg: string) { super(msg); }
}

export const isAdminRole = (r: Role) => r === "admin" || r === "super_admin";

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getSession();
  if (!u) throw new AuthError(401, "Sign in required");
  if (roles && !roles.includes(u.role)) throw new AuthError(403, "You do not have access to this area");
  return u;
}

export const requireAdmin = () => requireUser(["admin", "super_admin"]);

/** Returns the merchant ids the user may manage. Admins are handled separately. */
export async function memberMerchantIds(userId: string): Promise<string[]> {
  return (await q<{ merchant_id: string }>("SELECT merchant_id FROM merchant_members WHERE user_id = $1", [userId])).map((r) => r.merchant_id);
}

export async function requireMerchantAccess(merchantId: string): Promise<SessionUser> {
  const u = await requireUser(["merchant", "admin", "super_admin"]);
  if (isAdminRole(u.role)) return u;
  const ids = await memberMerchantIds(u.id);
  if (!ids.includes(merchantId)) throw new AuthError(403, "You cannot manage this merchant");
  return u;
}
