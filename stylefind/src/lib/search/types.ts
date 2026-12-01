import type { Country } from "../money";
import type { ParsedQuery } from "./parser";

export type SortKey = "relevance" | "nearest" | "fastest_delivery" | "lowest_price" | "highest_rating" | "recent";
export const SORT_KEYS: SortKey[] = ["relevance", "nearest", "fastest_delivery", "lowest_price", "highest_rating", "recent"];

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
