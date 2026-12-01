import { handle, json, limit } from "@/lib/api";
import { geocode } from "@/lib/geo";
import { isCountry } from "@/lib/money";

export const GET = handle(async (req) => {
  limit(req, "geocode", 30);
  const u = new URL(req.url);
  const country = u.searchParams.get("country");
  const text = (u.searchParams.get("q") ?? "").trim();
  if (!isCountry(country) || !text) return json({ error: "Enter a postcode / ZIP code." }, 400);
  const g = await geocode(text, country);
  if (!g) return json({ error: country === "GB" ? "We couldn't find that postcode." : "We couldn't find that ZIP code." }, 404);
  return json(g);
});
