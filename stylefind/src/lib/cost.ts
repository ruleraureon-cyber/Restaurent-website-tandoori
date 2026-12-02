/*
 * "Total to your door": product price + the cheapest delivery option the retailer has CONFIRMED
 * for the shopper's country (and location, for local delivery). If no confirmed option exists we
 * return null — the UI then says delivery cost is unknown rather than guessing.
 */
import type { DeliverySummary } from "./search/types";

export type Delivered = { totalMinor: number; deliveryMinor: number; maxDays: number | null; kind: DeliverySummary["kind"] };

export function deliveredCost(priceMinor: number, currency: string, options: (DeliverySummary & { usable?: boolean })[]): Delivered | null {
  let best: Delivered | null = null;
  for (const o of options) {
    if (!o.verified || o.kind === "store_collection" || o.usable === false) continue;
    if (o.priceMinor == null) continue; // price not confirmed -> can't state a total
    if (o.currency && o.currency !== currency) continue;
    const fee = o.freeOverMinor != null && priceMinor >= o.freeOverMinor ? 0 : o.priceMinor;
    const cand = { totalMinor: priceMinor + fee, deliveryMinor: fee, maxDays: o.maxDays, kind: o.kind };
    if (!best || cand.totalMinor < best.totalMinor || (cand.totalMinor === best.totalMinor && (cand.maxDays ?? 99) < (best.maxDays ?? 99))) best = cand;
  }
  return best;
}
