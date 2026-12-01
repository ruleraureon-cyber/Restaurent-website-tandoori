/* Typed, validated access to configuration. Secrets are read only on the server. */

export type AppEnv = "development" | "staging" | "production" | "test";

function str(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const env = {
  get appEnv(): AppEnv {
    const v = (str("APP_ENV") ?? (process.env.NODE_ENV === "test" ? "test" : "development")) as AppEnv;
    return ["development", "staging", "production", "test"].includes(v) ? v : "development";
  },
  get appUrl() { return str("APP_URL") ?? "http://localhost:3000"; },
  get databaseUrl() {
    const v = str("DATABASE_URL");
    if (!v) throw new Error("DATABASE_URL is not configured");
    return v;
  },
  get databaseSsl() { return str("DATABASE_SSL") === "true"; },
  get encryptionKey() { return str("APP_ENCRYPTION_KEY"); },
  get meiliHost() { return str("MEILI_HOST"); },
  get meiliKey() { return str("MEILI_API_KEY"); },
  get mapboxToken() { return str("MAPBOX_TOKEN"); },
  get usePostcodesIo() { return str("GEOCODER_POSTCODES_IO") !== "false"; },
  get useZippopotam() { return str("GEOCODER_ZIPPOPOTAM") !== "false"; },
  get stripeKey() { return str("STRIPE_SECRET_KEY"); },
  get stripeWebhookSecret() { return str("STRIPE_WEBHOOK_SECRET"); },
  get anthropicKey() { return str("ANTHROPIC_API_KEY"); },
  get anthropicModel() { return str("ANTHROPIC_MODEL") ?? "claude-opus-5-5"; },
  get firecrawlKey() { return str("FIRECRAWL_API_KEY"); },
  get allowDemoData() { return this.appEnv !== "production" && str("ALLOW_DEMO_DATA") === "true"; },
  get allowPrivateFeedHosts() { return this.appEnv !== "production" && this.appEnv !== "staging" && str("ALLOW_PRIVATE_FEED_HOSTS") === "true"; },
  get isProduction() { return this.appEnv === "production"; },
};

/** Which optional services are configured. Shown honestly in the admin dashboard. */
export function serviceStatus() {
  return [
    { name: "PostgreSQL", configured: !!str("DATABASE_URL"), required: true },
    { name: "Meilisearch", configured: !!env.meiliHost, required: false, fallback: "PostgreSQL full-text search" },
    { name: "Stripe billing", configured: !!env.stripeKey, required: false, fallback: "Billing disabled" },
    { name: "Stripe webhooks", configured: !!env.stripeWebhookSecret, required: false, fallback: "Subscription status not synced" },
    { name: "Mapbox geocoding", configured: !!env.mapboxToken, required: false, fallback: "postcodes.io / Zippopotam.us, then offline area table" },
    { name: "Anthropic (AI assist)", configured: !!env.anthropicKey, required: false, fallback: "Rule-based query parser only" },
    { name: "Firecrawl", configured: !!env.firecrawlKey, required: false, fallback: "Feed and platform integrations only" },
    { name: "Credential encryption key", configured: !!env.encryptionKey, required: true },
  ];
}
