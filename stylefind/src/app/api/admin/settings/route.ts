import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { toggleCategory, toggleCountry } from "@/lib/admin";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("category"), slug: z.string(), enabled: z.boolean() }),
  z.object({ type: z.literal("country"), code: z.enum(["GB", "US"]), enabled: z.boolean() }),
  z.object({ type: z.literal("plan"), code: z.enum(["free", "standard", "premium"]), currency: z.enum(["GBP", "USD"]), monthlyMinor: z.number().int().min(0).max(1_000_000), stripePriceId: z.string().max(100).optional().nullable() }),
]);
export const PATCH = handle(async (req) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, schema);
  if (b.type === "category") await toggleCategory(admin, b.slug, b.enabled);
  else if (b.type === "country") await toggleCountry(admin, b.code, b.enabled);
  else {
    await q("UPDATE plans SET monthly_minor=$3, stripe_price_id=nullif($4,'') WHERE code=$1 AND currency=$2", [b.code, b.currency, b.monthlyMinor, b.stripePriceId ?? ""]);
    await audit({ id: admin.id, role: admin.role }, "plan.update", "plan", `${b.code}:${b.currency}`, { monthlyMinor: b.monthlyMinor });
  }
  return json({ ok: true, message: "Saved" });
});
