export type NormVariant = { externalId: string; title?: string; sku?: string; size?: string; colour?: string; priceMinor: number; inStock: boolean | null; quantity?: number | null };

export type NormProduct = {
  externalId: string;
  title: string;
  description: string;
  url: string;
  imageUrl: string | null;
  brand: string | null;
  categories: string[];
  gender: "men" | "women" | "kids" | "unisex" | null;
  colours: string[];
  sizes: string[];
  materials: string[];
  styleTags: string[];
  priceMinor: number;
  compareAtMinor: number | null;
  currency: string;
  inStock: boolean | null;
  variants: NormVariant[];
};

export type FetchResult = { products: NormProduct[]; warnings: string[]; source: string };

export type IntegrationKind = "shopify" | "woocommerce" | "wix" | "magento" | "csv_feed" | "xml_feed" | "custom_api" | "firecrawl";

export type IntegrationConfig = {
  kind: IntegrationKind;
  feedUrl: string;
  currency: string;          // merchant's selling currency for this country
  siteOrigin: string;        // verified website origin; product URLs must stay on it
  credentials?: string | null;
  settings?: Record<string, unknown>;
};
