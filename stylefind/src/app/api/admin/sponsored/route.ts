import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { createSponsored } from "@/lib/admin";

export const POST = handle(async (req) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({
    merchantId: z.string().uuid(), country: z.enum(["GB", "US"]), categories: z.array(z.string()).default([]), keywords: z.array(z.string().max(40)).max(30).default([]),
    startsAt: z.string().min(8), endsAt: z.string().min(8), budgetMinor: z.number().int().min(0).default(0),
  }));
  const id = await createSponsored(admin, b);
  return json({ ok: true, id, message: "Sponsored placement created" }, 201);
});
