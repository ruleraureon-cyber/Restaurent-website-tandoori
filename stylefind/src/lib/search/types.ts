import type { Country } from "../money";
import type { ParsedQuery } from "./parser";
import type { FitProfile } from "../fit";

export type SortKey = "relevance" | "nearest" | "fastest_delivery" | "lowest_price" | "lowest_delivered" | "highest_rating" | "recent";
export const SORT_KEYS: SortKey[] = ["relevance", "nearest", "fastest_delivery", "lowest_price", "lowest_delivered", "highest_rating", "recent"];

export type SearchFilters = {
  merchantTypes?: ("physical" | "online" | "hybrid")[];
  categories?: string[];
  gender?: "men" | "women" | "kids";
  brand?: string;
  colour?: string;
  size?: string;
  priceMinMinor?: number;
  priceMaxMinor?: number;
  delivery?: "any_verified" | "next_day" | "collection";
  inStock?: boolean;
  radiusKm?: number;
  /** Get it today: in stock at a nearby shop that is open today, or confirmed same-day delivery. */
  readyToday?: boolean;
  /** Only products with the shopper's size in stock (needs a fit profile). */
  mySize?: boolean;
};

export type SearchRequest = {
  query: string;
  country: Country;
  location?: { lat: number; lng: number; postalArea?: string | null; label?: string } | null;
  filters?: SearchFilters;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
  log?: boolean;
  fit?: FitProfile | null;
  /** Clock override for tests ("open now" depends on time). */
  now?: Date;
};

export type ProductPreview = {
  id: string;
  title: string;
  imageUrl: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  currency: string;
  sizes: string[];
  colours: string[];
  brand: string | null;
  inStock: boolean | null;
  availabilityConfidence: string;
  lastSyncedAt: string;
  isDemo: boolean;
  categories?: string[];
  gender?: string | null;
  /** Variant sizes the retailer reports in stock. */
  sizesInStock?: string[];
  /** The shopper's matching size when it is in stock. */
  yourSize?: string | null;
  /** Price + cheapest confirmed delivery to the shopper (null = delivery cost not confirmed). */
  deliveredMinor?: number | null;
  deliveryDays?: number | null;
};

export type DeliverySummary = {
  kind: "local_delivery" | "national_shipping" | "international_shipping" | "store_collection";
  minDays: number | null;
  maxDays: number | null;
  priceMinor: number | null;
  freeOverMinor: number | null;
  currency: string | null;
  verified: boolean;
};

export type MerchantResult = {
  id: string;
  slug: string;
  name: string;
  domain: string | null;
  description: string;
  logoUrl: string | null;
  merchantType: "physical" | "online" | "hybrid";
  priceTier: string | null;
  isDemo: boolean;
  distanceKm: number | null;
  nearestStore: { name: string; city: string; postalCode: string } | null;
  products: ProductPreview[];
  matchCount: number;
  lowestPriceMinor: number | null;
  currency: string | null;
  delivery: DeliverySummary[];
  fastestVerifiedDays: number | null;
  rating: { value: number; count: number; source: string; url: string } | null;
  sponsored: boolean;
  approvedAt: string | null;
  score: number;
  openLabel: string | null;
  openNow: boolean | null;
  readyToday: boolean;
  lowestDeliveredMinor: number | null;
};

export type SearchResponse = {
  query: string;
  parsed: ParsedQuery;
  country: Country;
  engine: "postgres" | "meilisearch";
  aiAssisted: boolean;
  location: { lat: number; lng: number; label?: string } | null;
  notes: string[];
  sponsored: MerchantResult[];
  results: MerchantResult[];
  total: number;
  page: number;
  pageSize: number;
  searchEventId: string | null;
  tookMs: number;
  facets: { brands: { name: string; count: number }[]; colours: { name: string; count: number }[]; sizes: { name: string; count: number }[]; merchantTypes: Record<string, number> };
  suggestions: string[];
};

export type CandidateProduct = { id: string; merchantId: string; score: number };

export interface ProductEngine {
  name: "postgres" | "meilisearch";
  findProducts(parsed: ParsedQuery, req: SearchRequest, limit: number): Promise<CandidateProduct[]>;
}
