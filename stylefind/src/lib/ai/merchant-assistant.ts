/*
 * Optional merchant assistant. It sees only this merchant's own data, answers questions and drafts
 * text. It never changes anything itself: drafts are returned for the merchant to review and apply.
 */
import { complete } from "./claude";
import { merchantAnalytics } from "../analytics";
import { one } from "../db";

const SYSTEM = `You are the STYLEFIND merchant assistant. STYLEFIND is a discovery platform that sends shoppers to retailers' own websites; it does not sell or ship.
Use ONLY the merchant data provided. If something isn't in the data, say you don't know. Never invent sales, stock, prices, delivery promises or ratings.
STYLEFIND cannot see purchases made on the retailer's website, so never claim conversion or revenue figures.
Be concise and practical: short paragraphs or a few bullet points, UK or US spelling to match the merchant's country.`;

async function contextFor(merchantId: string) {
  const m = await one<any>("SELECT business_name, description, merchant_type, country, plan, status, price_tier, category_slugs FROM merchants WHERE id=$1", [merchantId]);
  const stats = await one<any>(
    `SELECT count(*)::int AS products, count(*) FILTER (WHERE image_url IS NULL)::int AS no_image, count(*) FILTER (WHERE cardinality(colours)=0)::int AS no_colour,
            count(*) FILTER (WHERE cardinality(sizes)=0)::int AS no_size, count(*) FILTER (WHERE in_stock IS NULL)::int AS unknown_stock,
            count(*) FILTER (WHERE length(description) < 20)::int AS thin_description FROM products WHERE merchant_id=$1`, [merchantId]);
  const delivery = await one<any>("SELECT count(*) FILTER (WHERE verified)::int AS confirmed, count(*) FILTER (WHERE NOT verified)::int AS unconfirmed FROM delivery_options WHERE merchant_id=$1", [merchantId]);
  const analytics = await merchantAnalytics(merchantId, m.plan);
  return { merchant: m, catalogue: stats, delivery, analytics: { days: analytics.days, impressions: analytics.impressions, clicks: analytics.clicks, ctr: analytics.ctr, profileViews: analytics.profile_views, topQueries: analytics.topQueries } };
}

export async function askAssistant(merchantId: string, question: string): Promise<string | null> {
  const ctx = await contextFor(merchantId);
  return complete(SYSTEM, `Merchant data (JSON):\n${JSON.stringify(ctx)}\n\nQuestion: ${question.slice(0, 1000)}`, 1500);
}

export async function draftDescription(merchantId: string, notes: string): Promise<string | null> {
  const ctx = await contextFor(merchantId);
  const out = await complete(SYSTEM + "\nWhen asked for a shop description, reply with the description text only (max 600 characters), no preamble.",
    `Merchant data (JSON):\n${JSON.stringify(ctx.merchant)}\n\nWrite a shop description for STYLEFIND. Notes from the merchant: ${notes.slice(0, 500) || "(none)"}`, 600);
  return out ? out.slice(0, 1000) : null;
}
