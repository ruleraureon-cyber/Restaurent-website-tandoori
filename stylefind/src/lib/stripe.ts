/*
 * Stripe merchant subscriptions (Checkout + Billing Portal + webhooks) over the REST API.
 * Disabled unless STRIPE_SECRET_KEY is set; the UI says so rather than pretending.
 * Purchases on retailers' own websites are never tracked or charged here.
 */
import crypto from "node:crypto";
import { env } from "./env";
import { one, oneSystem, qSystem } from "./db";
import { audit } from "./audit";

export const stripeEnabled = () => !!env.stripeKey;

async function stripe(path: string, params: Record<string, string>) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.stripeKey}`, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Stripe: ${body?.error?.message ?? res.status}`);
  return body;
}

export async function createCheckout(merchantId: string, plan: "standard" | "premium", currency: "GBP" | "USD", email: string) {
  if (!stripeEnabled()) throw new Error("Billing is not configured on this environment (STRIPE_SECRET_KEY missing).");
  const p = await one<{ stripe_price_id: string | null; monthly_minor: number }>("SELECT stripe_price_id, monthly_minor FROM plans WHERE code=$1 AND currency=$2 AND active", [plan, currency]);
  if (!p) throw new Error("Unknown plan");
  const params: Record<string, string> = {
    mode: "subscription", customer_email: email, client_reference_id: merchantId,
    success_url: `${env.appUrl}/merchant/billing?status=success`, cancel_url: `${env.appUrl}/merchant/billing?status=cancelled`,
    "metadata[merchant_id]": merchantId, "metadata[plan]": plan, "subscription_data[metadata][merchant_id]": merchantId, "subscription_data[metadata][plan]": plan,
    "line_items[0][quantity]": "1",
  };
  if (p.stripe_price_id) params["line_items[0][price]"] = p.stripe_price_id;
  else Object.assign(params, {
    "line_items[0][price_data][currency]": currency.toLowerCase(), "line_items[0][price_data][unit_amount]": String(p.monthly_minor),
    "line_items[0][price_data][recurring][interval]": "month", "line_items[0][price_data][product_data][name]": `STYLEFIND ${plan[0].toUpperCase()}${plan.slice(1)}`,
  });
  const s = await stripe("checkout/sessions", params);
  return s.url as string;
}

export async function createPortal(merchantId: string) {
  if (!stripeEnabled()) throw new Error("Billing is not configured on this environment.");
  const sub = await oneSystem<{ stripe_customer_id: string | null }>("SELECT stripe_customer_id FROM subscriptions WHERE merchant_id=$1 AND stripe_customer_id IS NOT NULL ORDER BY created_at DESC LIMIT 1", [merchantId]);
  if (!sub?.stripe_customer_id) throw new Error("No billing account yet.");
  return (await stripe("billing_portal/sessions", { customer: sub.stripe_customer_id, return_url: `${env.appUrl}/merchant/billing` })).url as string;
}

/** Verifies the Stripe-Signature header (v1 scheme, 5-minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, toleranceSec = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]).filter((x) => x.length === 2).map(([k, v]) => [k, v]));
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSec || sigs.length === 0) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export async function handleStripeEvent(event: { type: string; data: { object: any } }) {
  const o = event.data.object;
  if (event.type === "checkout.session.completed" && o.mode === "subscription") {
    const merchantId = o.metadata?.merchant_id ?? o.client_reference_id;
    const plan = o.metadata?.plan;
    if (!merchantId || !["standard", "premium"].includes(plan)) return;
    await qSystem(`INSERT INTO subscriptions (merchant_id, plan, currency, status, stripe_customer_id, stripe_subscription_id)
             VALUES ($1,$2,upper($3),'active',$4,$5) ON CONFLICT (stripe_subscription_id) DO UPDATE SET status='active', updated_at=now()`,
      [merchantId, plan, o.currency ?? "gbp", o.customer, o.subscription]);
    await qSystem("UPDATE merchants SET plan=$2 WHERE id=$1", [merchantId, plan]);
    await audit({ id: null, role: "system" }, "billing.subscribed", "merchant", merchantId, { plan });
  }
  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const status = event.type.endsWith("deleted") ? "canceled" : o.status;
    const row = await oneSystem<{ merchant_id: string; plan: string }>(
      `UPDATE subscriptions SET status=$2, current_period_end=to_timestamp($3), updated_at=now() WHERE stripe_subscription_id=$1 RETURNING merchant_id, plan`,
      [o.id, status, o.current_period_end ?? o.items?.data?.[0]?.current_period_end ?? null]);
    if (row) {
      await qSystem("UPDATE merchants SET plan = CASE WHEN $2 IN ('active','trialing','past_due') THEN $3 ELSE 'free' END WHERE id=$1", [row.merchant_id, status, row.plan]);
      await audit({ id: null, role: "system" }, "billing.status", "merchant", row.merchant_id, { status });
    }
  }
}
