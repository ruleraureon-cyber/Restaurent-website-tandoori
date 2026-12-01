/* Optional AI summary of aggregate search trends (no personal data is sent: only query counts). */
import { handle, json, HttpError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { platformAnalytics } from "@/lib/analytics";
import { complete } from "@/lib/ai/claude";
import { env } from "@/lib/env";

export const POST = handle(async () => {
  await requireAdmin();
  if (!env.anthropicKey) throw new HttpError(503, "AI summaries need ANTHROPIC_API_KEY. The tables on this page are the source data.");
  const a = await platformAnalytics(30);
  const out = await complete("You summarise search analytics for a fashion discovery platform's operations team. Use only the data given. Highlight demand we can't serve (zero-result searches), notable trends, and 3 concrete actions (e.g. retailer categories to recruit). Be concise.",
    JSON.stringify({ totals: a.totals, topQueries: a.topQueries, zeroResultQueries: a.zeroQueries, byCountry: a.byCountry }), 1200);
  if (!out) throw new HttpError(502, "No summary available right now.");
  return json({ ok: true, text: out });
});
