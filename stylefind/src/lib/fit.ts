/*
 * "My sizes": a shopper's sizes, stored only in a cookie on their device (sf_sizes).
 * Used to show "Your size in stock" from the retailer's own variant stock data.
 */
export type FitProfile = { top?: string; waist?: string; dress?: string; shoe?: string; kids?: string };

export function parseFit(raw: string | undefined | null): FitProfile | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw));
    const clean = (s: unknown) => (typeof s === "string" && /^[A-Za-z0-9.\-/ ]{1,10}$/.test(s) ? s.trim().toUpperCase() : undefined);
    const f: FitProfile = { top: clean(v.top), waist: clean(v.waist), dress: clean(v.dress), shoe: clean(v.shoe), kids: clean(v.kids) };
    return Object.values(f).some(Boolean) ? f : null;
  } catch { return null; }
}

/** Which of the shopper's sizes apply to this product, based on its categories. */
export function sizesFor(fit: FitProfile, categories: string[], gender: string | null): string[] {
  // Kids' sizing first: a kids' shoe 11 is not an adult shoe 11.
  if (gender === "kids" || categories.includes("kids")) return fit.kids ? [fit.kids] : [];
  if (categories.includes("shoes")) return fit.shoe ? [fit.shoe] : [];
  return [fit.top, fit.waist, fit.dress].filter(Boolean) as string[];
}

export function fitLabel(fit: FitProfile): string {
  return [fit.top && `Top ${fit.top}`, fit.waist && `Waist ${fit.waist}`, fit.dress && `Dress ${fit.dress}`, fit.shoe && `Shoe ${fit.shoe}`, fit.kids && `Kids ${fit.kids}`].filter(Boolean).join(" · ");
}
