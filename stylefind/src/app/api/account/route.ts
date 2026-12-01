/* Customer data rights: export (GET) and erasure (DELETE). Merchant owners close accounts via support so listings are wound down properly. */
import { handle, json, HttpError } from "@/lib/api";
import { endSession, requireUser } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { audit } from "@/lib/audit";

export const GET = handle(async () => {
  const u = await requireUser();
  const user = await one("SELECT id, email, display_name, role, created_at FROM users WHERE id=$1", [u.id]);
  const profile = await one("SELECT country, postal_area, preferred_categories, marketing_opt_in, updated_at FROM customer_profiles WHERE user_id=$1", [u.id]);
  const sessions = await q("SELECT created_at, expires_at, user_agent FROM sessions WHERE user_id=$1", [u.id]);
  return json({ user, profile, sessions, note: "Searches and clicks are stored without any link to your account." });
});

export const DELETE = handle(async () => {
  const u = await requireUser(["customer"]).catch(() => { throw new HttpError(403, "Merchant and admin accounts are closed via support so listings can be wound down."); });
  await audit({ id: null, role: "customer" }, "account.erase", "user", null, {});
  await q("DELETE FROM users WHERE id=$1", [u.id]);
  await endSession();
  return json({ ok: true });
});
