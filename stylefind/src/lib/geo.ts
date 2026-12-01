/*
 * Location services.
 * Geocoding providers are tried in order and every result says where it came from:
 *   1. Mapbox (if MAPBOX_TOKEN)          - addresses, UK + US
 *   2. postcodes.io (UK, free, OGL data)  - postcodes and outward codes
 *   3. Zippopotam.us (US, free)           - ZIP codes
 *   4. Offline area table (below)         - approximate centroid of a postcode area / ZIP prefix / city,
 *                                           used only when the providers are unreachable; flagged approximate.
 */
import { env } from "./env";
import type { Country } from "./money";

export type GeoPoint = { lat: number; lng: number };
export type GeocodeResult = GeoPoint & { country: Country; label: string; postalArea: string | null; source: string; approximate: boolean };

const KM_PER_MI = 1.609344;
export const kmToMi = (km: number) => km / KM_PER_MI;
export const miToKm = (mi: number) => mi * KM_PER_MI;

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371.0088, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number, country: Country, unit?: "mi" | "km"): string {
  const u = unit ?? (country === "GB" || country === "US" ? "mi" : "km");
  const v = u === "mi" ? kmToMi(km) : km;
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${u}`;
}

/** Rough country from coordinates, for browser geolocation. */
export function countryFromPoint(p: GeoPoint): Country | null {
  if (p.lat >= 49.8 && p.lat <= 60.95 && p.lng >= -8.7 && p.lng <= 1.8) return "GB";
  if (p.lat >= 18.9 && p.lat <= 71.4 && p.lng >= -179.2 && p.lng <= -66.9) return "US";
  return null;
}

export const UK_POSTCODE_RE = /^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})?$/i;
export const US_ZIP_RE = /^(\d{5})(?:-\d{4})?$/;

export function normalisePostal(input: string, country: Country): { full: string; area: string } | null {
  const s = input.trim().toUpperCase();
  if (country === "GB") {
    const m = s.match(UK_POSTCODE_RE);
    if (!m) return null;
    return { full: m[2] ? `${m[1]} ${m[2]}` : m[1], area: m[1] };
  }
  const m = s.match(US_ZIP_RE);
  return m ? { full: m[1], area: m[1] } : null;
}

// ---- offline approximations (centroids rounded to 2 dp; for fallback only)
const UK_AREAS: Record<string, [number, number, string]> = {
  AB: [57.15, -2.11, "Aberdeen"], B: [52.48, -1.9, "Birmingham"], BA: [51.38, -2.36, "Bath"], BD: [53.8, -1.76, "Bradford"],
  BH: [50.72, -1.88, "Bournemouth"], BN: [50.83, -0.14, "Brighton"], BR: [51.4, 0.02, "Bromley"], BS: [51.45, -2.59, "Bristol"],
  BT: [54.6, -5.93, "Belfast"], CB: [52.21, 0.12, "Cambridge"], CF: [51.48, -3.18, "Cardiff"], CH: [53.19, -2.89, "Chester"],
  CM: [51.74, 0.47, "Chelmsford"], CR: [51.37, -0.1, "Croydon"], CT: [51.28, 1.08, "Canterbury"], CV: [52.41, -1.51, "Coventry"],
  DD: [56.46, -2.97, "Dundee"], DE: [52.92, -1.48, "Derby"], E: [51.53, -0.03, "East London"], EC: [51.52, -0.09, "City of London"],
  EH: [55.95, -3.19, "Edinburgh"], EX: [50.72, -3.53, "Exeter"], G: [55.86, -4.25, "Glasgow"], GU: [51.24, -0.57, "Guildford"],
  HU: [53.74, -0.33, "Hull"], KT: [51.41, -0.3, "Kingston upon Thames"], L: [53.41, -2.98, "Liverpool"], LE: [52.64, -1.13, "Leicester"],
  LS: [53.8, -1.55, "Leeds"], M: [53.48, -2.24, "Manchester"], MK: [52.04, -0.76, "Milton Keynes"], N: [51.57, -0.11, "North London"],
  NE: [54.98, -1.61, "Newcastle"], NG: [52.95, -1.15, "Nottingham"], NR: [52.63, 1.3, "Norwich"], NW: [51.55, -0.18, "North West London"],
  OX: [51.75, -1.26, "Oxford"], PL: [50.38, -4.14, "Plymouth"], PO: [50.82, -1.09, "Portsmouth"], RG: [51.45, -0.97, "Reading"],
  RH: [51.24, -0.17, "Redhill"], S: [53.38, -1.47, "Sheffield"], SA: [51.62, -3.94, "Swansea"], SE: [51.47, -0.06, "South East London"],
  SN: [51.56, -1.78, "Swindon"], SO: [50.91, -1.4, "Southampton"], ST: [53.0, -2.18, "Stoke-on-Trent"], SW: [51.46, -0.17, "South West London"],
  TN: [51.19, 0.27, "Tonbridge"], W: [51.51, -0.2, "West London"], WC: [51.52, -0.12, "Central London"], WV: [52.59, -2.13, "Wolverhampton"],
  YO: [53.96, -1.08, "York"],
};
const US_ZIP3: Record<string, [number, number, string]> = {
  "021": [42.36, -71.06, "Boston, MA"], "070": [40.74, -74.17, "Newark, NJ"], "100": [40.75, -73.99, "New York, NY"], "101": [40.75, -73.99, "New York, NY"],
  "102": [40.71, -74.01, "New York, NY"], "104": [40.84, -73.87, "Bronx, NY"], "112": [40.65, -73.95, "Brooklyn, NY"], "113": [40.73, -73.82, "Queens, NY"],
  "191": [39.95, -75.17, "Philadelphia, PA"], "200": [38.9, -77.04, "Washington, DC"], "303": [33.75, -84.39, "Atlanta, GA"], "331": [25.77, -80.19, "Miami, FL"],
  "372": [36.16, -86.78, "Nashville, TN"], "482": [42.33, -83.05, "Detroit, MI"], "554": [44.98, -93.27, "Minneapolis, MN"], "606": [41.88, -87.63, "Chicago, IL"],
  "752": [32.78, -96.8, "Dallas, TX"], "770": [29.76, -95.37, "Houston, TX"], "787": [30.27, -97.74, "Austin, TX"], "802": [39.74, -104.99, "Denver, CO"],
  "850": [33.45, -112.07, "Phoenix, AZ"], "891": [36.17, -115.14, "Las Vegas, NV"], "900": [34.05, -118.25, "Los Angeles, CA"], "902": [33.9, -118.3, "Los Angeles area, CA"],
  "921": [32.72, -117.16, "San Diego, CA"], "941": [37.77, -122.42, "San Francisco, CA"], "972": [45.52, -122.68, "Portland, OR"], "981": [47.61, -122.33, "Seattle, WA"],
};
export const CITIES: { names: string[]; country: Country; lat: number; lng: number; label: string }[] = [
  { names: ["london"], country: "GB", lat: 51.507, lng: -0.128, label: "London" },
  { names: ["manchester"], country: "GB", lat: 53.48, lng: -2.24, label: "Manchester" },
  { names: ["birmingham"], country: "GB", lat: 52.48, lng: -1.9, label: "Birmingham" },
  { names: ["brighton"], country: "GB", lat: 50.82, lng: -0.14, label: "Brighton" },
  { names: ["leeds"], country: "GB", lat: 53.8, lng: -1.55, label: "Leeds" },
  { names: ["glasgow"], country: "GB", lat: 55.86, lng: -4.25, label: "Glasgow" },
  { names: ["edinburgh"], country: "GB", lat: 55.95, lng: -3.19, label: "Edinburgh" },
  { names: ["bristol"], country: "GB", lat: 51.45, lng: -2.59, label: "Bristol" },
  { names: ["liverpool"], country: "GB", lat: 53.41, lng: -2.98, label: "Liverpool" },
  { names: ["new york", "nyc", "new york city", "manhattan"], country: "US", lat: 40.758, lng: -73.985, label: "New York" },
  { names: ["brooklyn"], country: "US", lat: 40.65, lng: -73.95, label: "Brooklyn" },
  { names: ["los angeles", "la"], country: "US", lat: 34.05, lng: -118.25, label: "Los Angeles" },
  { names: ["chicago"], country: "US", lat: 41.88, lng: -87.63, label: "Chicago" },
  { names: ["san francisco", "sf"], country: "US", lat: 37.77, lng: -122.42, label: "San Francisco" },
  { names: ["miami"], country: "US", lat: 25.77, lng: -80.19, label: "Miami" },
  { names: ["austin"], country: "US", lat: 30.27, lng: -97.74, label: "Austin" },
  { names: ["boston"], country: "US", lat: 42.36, lng: -71.06, label: "Boston" },
  { names: ["seattle"], country: "US", lat: 47.61, lng: -122.33, label: "Seattle" },
];

export function offlineGeocode(input: string, country: Country): GeocodeResult | null {
  const p = normalisePostal(input, country);
  if (country === "GB" && p) {
    const letters = p.area.match(/^[A-Z]+/)![0];
    const hit = UK_AREAS[letters] ?? UK_AREAS[letters[0]];
    if (hit) return { lat: hit[0], lng: hit[1], country, label: `${p.full} (near ${hit[2]})`, postalArea: p.area, source: "offline-area-table", approximate: true };
  }
  if (country === "US" && p) {
    const hit = US_ZIP3[p.full.slice(0, 3)];
    if (hit) return { lat: hit[0], lng: hit[1], country, label: `${p.full} (${hit[2]})`, postalArea: p.full, source: "offline-area-table", approximate: true };
  }
  const city = CITIES.find((c) => c.country === country && c.names.includes(input.trim().toLowerCase()));
  if (city) return { lat: city.lat, lng: city.lng, country, label: city.label, postalArea: null, source: "offline-city-table", approximate: true };
  return null;
}

async function fetchJson(url: string, ms = 4000): Promise<any> {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "STYLEFIND/0.1 (geocoder)" } });
  if (!r.ok) return null;
  return r.json();
}

export async function geocode(input: string, country: Country): Promise<GeocodeResult | null> {
  const text = input.trim().slice(0, 120);
  if (!text) return null;
  const postal = normalisePostal(text, country);

  if (env.mapboxToken) {
    try {
      const d = await fetchJson(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(text)}&country=${country.toLowerCase()}&limit=1&access_token=${env.mapboxToken}`);
      const f = d?.features?.[0];
      if (f) {
        const [lng, lat] = f.geometry.coordinates;
        return { lat, lng, country, label: f.properties?.full_address ?? f.properties?.name ?? text, postalArea: postal?.area ?? null, source: "mapbox", approximate: false };
      }
    } catch { /* fall through */ }
  }
  if (country === "GB" && postal && env.usePostcodesIo) {
    try {
      const path = postal.full.includes(" ") ? `postcodes/${encodeURIComponent(postal.full)}` : `outcodes/${encodeURIComponent(postal.area)}`;
      const d = await fetchJson(`https://api.postcodes.io/${path}`);
      const r = d?.result;
      if (r?.latitude != null) {
        const place = r.admin_district?.[0] ?? r.admin_district ?? r.parish ?? "";
        return { lat: r.latitude, lng: r.longitude, country, label: `${postal.full}${place ? `, ${place}` : ""}`, postalArea: postal.area, source: "postcodes.io", approximate: !postal.full.includes(" ") };
      }
    } catch { /* fall through */ }
  }
  if (country === "US" && postal && env.useZippopotam) {
    try {
      const d = await fetchJson(`https://api.zippopotam.us/us/${postal.full}`);
      const pl = d?.places?.[0];
      if (pl) return { lat: Number(pl.latitude), lng: Number(pl.longitude), country, label: `${postal.full}, ${pl["place name"]}, ${pl["state abbreviation"]}`, postalArea: postal.full, source: "zippopotam.us", approximate: false };
    } catch { /* fall through */ }
  }
  return offlineGeocode(text, country);
}
