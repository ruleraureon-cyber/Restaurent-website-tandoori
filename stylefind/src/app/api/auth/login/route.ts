import { z } from "zod";
import { handle, json, limit, parseBody } from "@/lib/api";
import { startSession, verifyCredentials } from "@/lib/auth";
import { audit } from "@/lib/audit";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) });

export const POST = handle(async (req) => {
  limit(req, "login", 10, 10 * 60_000);
  const { email, password } = await parseBody(req, schema);
  const r = await verifyCredentials(email, password);
  if (!r.ok) {
    const msg = r.reason === "locked" ? "Too many attempts. Try again in 15 minutes." : r.reason === "suspended" ? "This account is suspended. Contact support." : "Email or password is incorrect.";
    return json({ error: msg }, r.reason === "locked" ? 429 : 401);
  }
  await startSession(r.user.id);
  await audit({ id: r.user.id, role: r.user.role }, "auth.login", "user", r.user.id);
  const next = r.user.role === "merchant" ? "/merchant/dashboard" : r.user.role === "customer" ? "/account" : "/admin";
  return json({ ok: true, role: r.user.role, next });
});
