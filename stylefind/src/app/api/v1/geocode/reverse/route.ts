import { handle, json, limit } from "@/lib/api";
import { countryFromPoint } from "@/lib/geo";

/* Only determines the country from device coordinates; coordinates are not stored server-side. */
export const GET = handle(async (req) => {
  limit(req, "geocode", 30);
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat")), lng = Number(u.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: "Invalid coordinates" }, 400);
  const country = countryFromPoint({ lat, lng });
  if (!country) return json({ error: "STYLEFIND currently covers the UK and USA only." }, 404);
  return json({ country });
});
