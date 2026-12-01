/* Aggregated analytics. No customer identifiers are stored or reported. */
import { one, q, qSystem } from "./db";

export const PLAN_DAYS: Record<string, number> = { free: 7, standard: 30, premium: 90 };

export async function merchantAnalytics(merchantId: string, plan: string) {
  const days = PLAN_DAYS[plan] ?? 7;
  const [totals] = await q<{ impressions: number; sponsored_impressions: number; clicks: number; profile_views: number }>(
    `SELECT (SELECT count(*) FROM search_impressions WHERE merchant_id=$1 AND created_at > now() - make_interval(days => $2))::int AS impressions,
            (SELECT count(*) FROM search_impressions WHERE merchant_id=$1 AND sponsored AND created_at > now() - make_interval(days => $2))::int AS sponsored_impressions,
            (SELECT count(*) FROM referral_clicks WHERE merchant_id=$1 AND created_at > now() - make_interval(days => $2))::int AS clicks,
            (SELECT count(*) FROM profile_views WHERE merchant_id=$1 AND created_at > now() - make_interval(days => $2))::int AS profile_views`, [merchantId, days]);
  const daily = await q<{ day: string; impressions: number; clicks: number }>(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            (SELECT count(*) FROM search_impressions i WHERE i.merchant_id=$1 AND i.created_at >= d AND i.created_at < d + interval '1 day')::int AS impressions,
            (SELECT count(*) FROM referral_clicks r WHERE r.merchant_id=$1 AND r.created_at >= d AND r.created_at < d + interval '1 day')::int AS clicks
       FROM generate_series(date_trunc('day', now()) - make_interval(days => $2 - 1), date_trunc('day', now()), interval '1 day') d ORDER BY d`, [merchantId, days]);
  const topQueries = plan === "free" ? [] : await q<{ query: string; n: number }>(
    `SELECT lower(e.query) AS query, count(*)::int AS n FROM search_impressions i JOIN search_events e ON e.id = i.search_event_id
      WHERE i.merchant_id=$1 AND i.created_at > now() - make_interval(days => $2) GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [merchantId, days]);
  const bySource = await q<{ source: string; n: number }>(
    `SELECT source, count(*)::int AS n FROM referral_clicks WHERE merchant_id=$1 AND created_at > now() - make_interval(days => $2) GROUP BY 1 ORDER BY 2 DESC`, [merchantId, days]);
  const topProducts = plan === "premium" ? await q<{ title: string; n: number }>(
    `SELECT p.title, count(*)::int AS n FROM referral_clicks r JOIN products p ON p.id = r.product_id
      WHERE r.merchant_id=$1 AND r.created_at > now() - make_interval(days => $2) GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [merchantId, days]) : [];
  const ctr = totals.impressions ? totals.clicks / totals.impressions : null;
  return { days, plan, ...totals, ctr, daily, topQueries, bySource, topProducts };
}

export async function platformAnalytics(days = 30) {
  const totals = await one<any>(
    `SELECT (SELECT count(*) FROM search_events WHERE created_at > now() - make_interval(days => $1))::int AS searches,
            (SELECT count(*) FROM search_events WHERE result_merchants = 0 AND created_at > now() - make_interval(days => $1))::int AS zero_result,
            (SELECT round(avg(took_ms))::int FROM search_events WHERE created_at > now() - make_interval(days => $1)) AS avg_ms,
            (SELECT percentile_cont(0.95) WITHIN GROUP (ORDER BY took_ms)::int FROM search_events WHERE created_at > now() - make_interval(days => $1)) AS p95_ms,
            (SELECT count(*) FROM referral_clicks WHERE created_at > now() - make_interval(days => $1))::int AS referrals,
            (SELECT count(*) FROM merchants WHERE status='approved')::int AS approved_merchants,
            (SELECT count(*) FROM merchants WHERE status='pending')::int AS pending_merchants,
            (SELECT count(*) FROM products p JOIN merchants m ON m.id=p.merchant_id WHERE m.status='approved' AND p.visibility='visible')::int AS live_products,
            (SELECT count(*) FROM listing_reports WHERE status IN ('open','reviewing'))::int AS open_reports`, [days]);
  const topQueries = await q<{ query: string; n: number; avg_results: number }>(
    `SELECT lower(query) AS query, count(*)::int AS n, round(avg(result_merchants))::int AS avg_results FROM search_events
      WHERE created_at > now() - make_interval(days => $1) GROUP BY 1 ORDER BY 2 DESC LIMIT 15`, [days]);
  const zeroQueries = await q<{ query: string; n: number }>(
    `SELECT lower(query) AS query, count(*)::int AS n FROM search_events WHERE result_merchants = 0 AND created_at > now() - make_interval(days => $1)
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15`, [days]);
  const topMerchants = await q<{ business_name: string; slug: string; clicks: number }>(
    `SELECT m.business_name, m.slug, count(*)::int AS clicks FROM referral_clicks r JOIN merchants m ON m.id = r.merchant_id
      WHERE r.created_at > now() - make_interval(days => $1) GROUP BY 1,2 ORDER BY 3 DESC LIMIT 10`, [days]);
  const byCountry = await q<{ country: string; n: number }>(
    `SELECT coalesce(country,'?') AS country, count(*)::int AS n FROM search_events WHERE created_at > now() - make_interval(days => $1) GROUP BY 1`, [days]);
  return { days, totals, topQueries, zeroQueries, topMerchants, byCountry };
}

/** Revenue recorded from Stripe subscriptions (webhook-synced). Not an estimate of referral income. */
export async function revenueReport() {
  return qSystem<{ plan: string; currency: string; active: number; mrr_minor: number }>(
    `SELECT s.plan, s.currency, count(*)::int AS active, coalesce(sum(p.monthly_minor),0)::int AS mrr_minor
       FROM subscriptions s JOIN plans p ON p.code = s.plan AND p.currency = s.currency
      WHERE s.status IN ('active','trialing') GROUP BY 1,2 ORDER BY 1,2`);
}
