import { z } from "zod";

export const countrySchema = z.enum(["GB", "US"]);
export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
export const passwordSchema = z.string().min(10, "Use at least 10 characters").max(200)
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), "Use letters and at least one number");
export const urlSchema = z.string().trim().min(4).max(500).transform((v) => (/^https?:\/\//i.test(v) ? v : `https://${v}`)).pipe(z.string().url("Enter a valid web address"));
const bool = z.union([z.boolean(), z.enum(["true", "false", "on", "off"])]).transform((v) => v === true || v === "true" || v === "on");

export const registerMerchantSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(80),
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessEmail: emailSchema,
  businessType: z.enum(["sole_trader", "partnership", "limited_company", "llc", "corporation", "other"]),
  websiteUrl: urlSchema,
  country: countrySchema,
  merchantType: z.enum(["physical", "online", "hybrid"]),
  categories: z.array(z.string().regex(/^[a-z-]+$/)).max(12).default([]),
  priceTier: z.enum(["budget", "mid", "premium", "luxury"]).optional(),
  description: z.string().trim().max(1000).default(""),
  address: z.object({
    line1: z.string().trim().min(2).max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().min(2).max(100),
    region: z.string().trim().max(100).optional(), postalCode: z.string().trim().min(3).max(12),
  }).optional(),
  deliveryRegions: z.array(z.enum(["local_delivery", "national_shipping", "international_shipping"])).default([]),
  offersCollection: bool.default(false),
  acceptTerms: z.literal(true, { message: "You must accept the merchant agreement" }),
}).refine((d) => d.merchantType === "online" || !!d.address, { message: "A business address is required for physical shops", path: ["address"] });

export const profileSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000),
  logoUrl: z.string().trim().url().startsWith("https://").max(1000).or(z.literal("")).optional(),
  coverImageUrl: z.string().trim().url().startsWith("https://").max(1000).or(z.literal("")).optional(),
  priceTier: z.enum(["budget", "mid", "premium", "luxury"]).nullable().optional(),
  categories: z.array(z.string().regex(/^[a-z-]+$/)).max(12),
  styleTags: z.array(z.string().trim().toLowerCase().max(30)).max(12).default([]),
  merchantType: z.enum(["physical", "online", "hybrid"]),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const storeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(2).max(200), addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(100), region: z.string().trim().max(100).optional().nullable(), postalCode: z.string().trim().min(3).max(12),
  phone: z.string().trim().max(40).optional().nullable(),
  lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(),
  openingHours: z.partialRecord(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]), z.array(z.tuple([hhmm, hhmm])).max(3)).default({}),
  offersCollection: bool.default(false),
});

export const deliverySchema = z.object({
  kind: z.enum(["local_delivery", "national_shipping", "international_shipping", "store_collection"]),
  country: countrySchema,
  radiusKm: z.coerce.number().positive().max(500).optional().nullable(),
  minDays: z.coerce.number().int().min(0).max(60).optional().nullable(),
  maxDays: z.coerce.number().int().min(0).max(90).optional().nullable(),
  priceMinor: z.coerce.number().int().min(0).max(100000).optional().nullable(),
  freeOverMinor: z.coerce.number().int().min(0).max(10000000).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
  confirm: z.literal(true, { message: "Confirm this delivery information is accurate" }),
}).refine((d) => d.minDays == null || d.maxDays == null || d.maxDays >= d.minDays, { message: "Maximum days must be at least the minimum", path: ["maxDays"] })
  .refine((d) => d.kind !== "local_delivery" || d.radiusKm != null, { message: "Local delivery needs a radius", path: ["radiusKm"] });

export const integrationSchema = z.object({
  kind: z.enum(["shopify", "woocommerce", "wix", "magento", "csv_feed", "xml_feed", "custom_api", "firecrawl"]),
  feedUrl: urlSchema,
  credentials: z.string().trim().max(500).optional().nullable(),
  syncIntervalMinutes: z.coerce.number().int().min(60).max(10080).default(360),
  authorise: z.literal(true, { message: "Confirm you are authorised to share this catalogue" }),
});
