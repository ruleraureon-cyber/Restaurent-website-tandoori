import { env } from "@/lib/env";
import { handleStripeEvent, verifyStripeSignature } from "@/lib/stripe";

export async function POST(req: Request) {
  if (!env.stripeWebhookSecret) return Response.json({ error: "Webhook not configured" }, { status: 503 });
  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get("stripe-signature"), env.stripeWebhookSecret)) return Response.json({ error: "Bad signature" }, { status: 400 });
  try { await handleStripeEvent(JSON.parse(payload)); } catch (e) { console.error("[stripe] webhook failed", e); return Response.json({ error: "Failed" }, { status: 500 }); }
  return Response.json({ received: true });
}
