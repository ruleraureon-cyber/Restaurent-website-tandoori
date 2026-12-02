/*
 * Customer preferences live in two functional cookies set only when the customer chooses them:
 *   sf_country  "GB" | "US"
 *   sf_loc      approximate location the customer entered or shared: lat,lng,label,postal area
 * No account is needed and nothing is sent to third parties.
 */
import { cookies, headers } from "next/headers";
import { isCountry, type Country } from "./money";
import { parseFit, type FitProfile } from "./fit";

export type Loc = { lat: number; lng: number; label: string; area: string | null };

export async function getPrefs(): Promise<{ country: Country; location: Loc | null; countryChosen: boolean; fit: FitProfile | null }> {
  const jar = await cookies();
  const c = jar.get("sf_country")?.value;
  let country: Country = "GB";
  let countryChosen = false;
  if (isCountry(c)) { country = c; countryChosen = true; }
  else {
    const h = await headers();
    const geoCountry = h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry");
    if (geoCountry === "US") country = "US";
  }
  let location: Loc | null = null;
  const raw = jar.get("sf_loc")?.value;
  if (raw) {
    try {
      const v = JSON.parse(decodeURIComponent(raw));
      if (typeof v.lat === "number" && typeof v.lng === "number" && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 && v.c === country) {
        location = { lat: v.lat, lng: v.lng, label: String(v.label ?? "").slice(0, 80), area: v.area ? String(v.area).slice(0, 10) : null };
      }
    } catch { /* ignore malformed */ }
  }
  return { country, location, countryChosen, fit: parseFit(jar.get("sf_sizes")?.value) };
}
