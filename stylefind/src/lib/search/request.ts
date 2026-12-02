/* Maps URL query parameters (web) or JSON (API) onto a SearchRequest. Shared by the page and /api/v1/search. */
import type { Country } from "../money";
import { SORT_KEYS, type SearchFilters, type SearchRequest, type SortKey } from "./types";

type Getter = { get(k: string): string | null; getAll(k: string): string[] };

export function requestFromParams(sp: Getter, country: Country, location: SearchRequest["location"]): SearchRequest {
  const num = (k: string) => { const v = sp.get(k); if (!v) return undefined; const n = Number(v.replace(/[£$,]/g, "")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined; };
  const types = sp.getAll("type").filter((t): t is "physical" | "online" | "hybrid" => ["physical", "online", "hybrid"].includes(t));
  const gender = sp.get("gender");
  const delivery = sp.get("delivery");
  const filters: SearchFilters = {
    merchantTypes: types.length ? types : undefined,
    categories: sp.getAll("cat").filter((c) => /^[a-z-]{2,20}$/.test(c)).slice(0, 6),
    gender: gender === "men" || gender === "women" || gender === "kids" ? gender : undefined,
    brand: sp.get("brand")?.slice(0, 60) || undefined,
    colour: sp.get("colour")?.slice(0, 30) || undefined,
    size: sp.get("size")?.slice(0, 12) || undefined,
    priceMinMinor: num("min"), priceMaxMinor: num("max"),
    delivery: delivery === "any_verified" || delivery === "next_day" || delivery === "collection" ? delivery : undefined,
    inStock: sp.get("stock") === "1" || undefined,
    readyToday: sp.get("today") === "1" || undefined,
    mySize: sp.get("mysize") === "1" || undefined,
  };
  const sort = sp.get("sort");
  const lat = Number(sp.get("lat")), lng = Number(sp.get("lng"));
  const loc = sp.get("lat") && sp.get("lng") && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, label: sp.get("loc") ?? undefined } : location;
  return {
    query: (sp.get("q") ?? "").slice(0, 200),
    country, location: loc, filters,
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : undefined,
    page: Math.min(Math.max(Number(sp.get("page")) || 1, 1), 50),
  };
}
