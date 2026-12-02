/* GET /api/v1/search?q=&country=GB&lat=&lng=&type=&gender=&cat=&min=&max=&delivery=&sort=&page= — public JSON API (web + future native apps). */
import { handle, json, limit } from "@/lib/api";
import { search } from "@/lib/search/engine";
import { requestFromParams } from "@/lib/search/request";
import { getPrefs } from "@/lib/prefs";
import { isCountry } from "@/lib/money";

export const GET = handle(async (req) => {
  limit(req, "search", 60);
  const u = new URL(req.url);
  const prefs = await getPrefs();
  const c = u.searchParams.get("country");
  const country = isCountry(c) ? c : prefs.country;
  const r = requestFromParams(u.searchParams, country, prefs.location && prefs.location && country === prefs.country ? { lat: prefs.location.lat, lng: prefs.location.lng, postalArea: prefs.location.area, label: prefs.location.label } : null);
  if (!r.query.trim()) return json({ error: "Add a search term (q)." }, 400);
  const res = await search({ ...r, fit: prefs.fit, pageSize: Number(u.searchParams.get("pageSize")) || 10 });
  return json(res, 200, { "cache-control": "no-store" });
});
