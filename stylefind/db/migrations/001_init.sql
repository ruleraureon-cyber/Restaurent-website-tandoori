-- STYLEFIND core schema.
-- Conventions: uuid primary keys, timestamptz everywhere, money stored as integer minor units
-- (pence / cents) with an explicit ISO currency, countries as ISO 3166-1 alpha-2 ('GB', 'US').

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- ---------------------------------------------------------------- reference data
CREATE TABLE countries (
  code          char(2) PRIMARY KEY CHECK (code IN ('GB', 'US')),
  name          text NOT NULL,
  currency      char(3) NOT NULL,
  distance_unit text NOT NULL CHECK (distance_unit IN ('mi', 'km')),
  enabled       boolean NOT NULL DEFAULT true
);
INSERT INTO countries VALUES ('GB', 'United Kingdom', 'GBP', 'mi', true), ('US', 'United States', 'USD', 'mi', true);

CREATE TABLE categories (
  id         serial PRIMARY KEY,
  slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name       text NOT NULL,
  parent_id  int REFERENCES categories(id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  enabled    boolean NOT NULL DEFAULT true
);
INSERT INTO categories (slug, name, sort_order) VALUES
  ('mens', 'Men''s Fashion', 1), ('womens', 'Women''s Fashion', 2), ('kids', 'Kids'' Fashion', 3),
  ('shoes', 'Shoes', 4), ('accessories', 'Accessories', 5), ('sportswear', 'Sportswear', 6),
  ('streetwear', 'Streetwear', 7), ('luxury', 'Luxury', 8), ('formalwear', 'Formalwear', 9),
  ('casualwear', 'Casualwear', 10), ('winterwear', 'Winterwear', 11), ('summerwear', 'Summerwear', 12);

-- ---------------------------------------------------------------- users and auth
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  password_hash  text NOT NULL,
  display_name   text,
  role           text NOT NULL DEFAULT 'customer'
                 CHECK (role IN ('customer', 'merchant', 'admin', 'super_admin')),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  email_verified_at timestamptz,
  failed_logins  int NOT NULL DEFAULT 0,
  locked_until   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_idx ON users(email);

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash  text NOT NULL UNIQUE,           -- sha256 of the cookie token; the raw token is never stored
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  user_agent  text
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE customer_profiles (
  user_id          uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  country          char(2) REFERENCES countries(code),
  -- Deliberately coarse: an outward code / ZIP is stored, never a full address.
  postal_area      text,
  preferred_categories text[] NOT NULL DEFAULT '{}',
  marketing_opt_in boolean NOT NULL DEFAULT false,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- merchants
CREATE TABLE brands (
  id    serial PRIMARY KEY,
  name  text NOT NULL,
  slug  text NOT NULL UNIQUE
);
CREATE INDEX brands_name_trgm ON brands USING gin (lower(name) gin_trgm_ops);

CREATE TABLE merchants (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  business_name    text NOT NULL CHECK (length(business_name) BETWEEN 2 AND 120),
  business_email   text NOT NULL,
  business_type    text NOT NULL CHECK (business_type IN ('sole_trader', 'partnership', 'limited_company', 'llc', 'corporation', 'other')),
  -- physical: shop(s) with a website; online: online-only brand; hybrid: both.
  merchant_type    text NOT NULL CHECK (merchant_type IN ('physical', 'online', 'hybrid')),
  country          char(2) NOT NULL REFERENCES countries(code),
  description      text NOT NULL DEFAULT '',
  logo_url         text,
  cover_image_url  text,
  price_tier       text CHECK (price_tier IN ('budget', 'mid', 'premium', 'luxury')),
  style_tags       text[] NOT NULL DEFAULT '{}',
  category_slugs   text[] NOT NULL DEFAULT '{}',
  status           text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  status_reason    text,
  plan             text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'standard', 'premium')),
  is_demo          boolean NOT NULL DEFAULT false,   -- clearly labelled development data
  approved_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  search_vector    tsvector
);
CREATE INDEX merchants_status_idx ON merchants(status, country);
CREATE INDEX merchants_search_idx ON merchants USING gin (search_vector);
CREATE INDEX merchants_name_trgm ON merchants USING gin (lower(business_name) gin_trgm_ops);

-- Who may act for a merchant. Data isolation is enforced through this table.
CREATE TABLE merchant_members (
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'staff')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, user_id)
);
CREATE INDEX merchant_members_user_idx ON merchant_members(user_id);

CREATE TABLE merchant_websites (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id        uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  url                text NOT NULL,                -- canonical https origin, e.g. https://shop.example
  domain             text NOT NULL,
  is_primary         boolean NOT NULL DEFAULT true,
  verification_token text NOT NULL,
  verification_method text CHECK (verification_method IN ('dns_txt', 'meta_tag', 'well_known_file', 'admin_manual')),
  verified_at        timestamptz,
  last_check_at      timestamptz,
  last_check_error   text,
  referral_params    text,      -- optional affiliate / referral query string agreed with the merchant
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, domain)
);
-- One verified owner per domain across the platform.
CREATE UNIQUE INDEX merchant_websites_verified_domain ON merchant_websites(domain) WHERE verified_at IS NOT NULL;

CREATE TABLE store_locations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id   uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name          text NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text,
  city          text NOT NULL,
  region        text,                 -- county / state
  postal_code   text NOT NULL,
  country       char(2) NOT NULL REFERENCES countries(code),
  lat           double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng           double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  geocode_source text NOT NULL DEFAULT 'manual',
  phone         text,
  opening_hours jsonb NOT NULL DEFAULT '{}'::jsonb,  -- {"mon":[["09:00","17:30"]], ...}
  offers_collection boolean NOT NULL DEFAULT false,
  image_url     text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_locations_merchant_idx ON store_locations(merchant_id);
CREATE INDEX store_locations_latlng_idx ON store_locations(country, lat, lng);

-- Delivery facts are only ever what the merchant declared (or what came from their feed), never inferred.
CREATE TABLE delivery_options (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id   uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('local_delivery', 'national_shipping', 'international_shipping', 'store_collection')),
  country       char(2) NOT NULL REFERENCES countries(code),   -- the destination country this option serves
  regions       text[] NOT NULL DEFAULT '{}',                -- optional postcode areas / states
  radius_km     numeric(7,2),                                -- for local delivery, measured from a store
  min_days      int CHECK (min_days >= 0),
  max_days      int CHECK (max_days >= 0),
  order_cutoff  time,
  price_minor   int CHECK (price_minor >= 0),
  free_over_minor int CHECK (free_over_minor >= 0),
  currency      char(3),
  source        text NOT NULL DEFAULT 'merchant_declared' CHECK (source IN ('merchant_declared', 'feed', 'admin_verified')),
  verified      boolean NOT NULL DEFAULT false,              -- true only when confirmed by the merchant or admin
  verified_at   timestamptz,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (max_days IS NULL OR min_days IS NULL OR max_days >= min_days)
);
CREATE INDEX delivery_options_merchant_idx ON delivery_options(merchant_id, country);

-- Ratings appear only with a cited source.
CREATE TABLE merchant_ratings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  source_url  text NOT NULL,
  rating      numeric(3,2) NOT NULL CHECK (rating BETWEEN 0 AND 5),
  review_count int NOT NULL CHECK (review_count >= 0),
  captured_at timestamptz NOT NULL DEFAULT now(),
  verified_by uuid REFERENCES users(id)
);
CREATE INDEX merchant_ratings_merchant_idx ON merchant_ratings(merchant_id);

-- ---------------------------------------------------------------- integrations and products
CREATE TABLE merchant_integrations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id   uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('shopify', 'woocommerce', 'wix', 'magento', 'csv_feed', 'xml_feed', 'custom_api', 'firecrawl')),
  feed_url      text NOT NULL,
  -- Secrets (API tokens) are encrypted with APP_ENCRYPTION_KEY before storage.
  credentials_encrypted text,
  settings      jsonb NOT NULL DEFAULT '{}'::jsonb,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'error')),
  sync_interval_minutes int NOT NULL DEFAULT 360 CHECK (sync_interval_minutes >= 15),
  next_sync_at  timestamptz NOT NULL DEFAULT now(),
  last_synced_at timestamptz,
  consecutive_failures int NOT NULL DEFAULT 0,
  authorised_by uuid REFERENCES users(id),
  authorised_at timestamptz NOT NULL DEFAULT now(),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX merchant_integrations_due_idx ON merchant_integrations(status, next_sync_at);

CREATE TABLE sync_runs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES merchant_integrations(id) ON DELETE CASCADE,
  merchant_id    uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  trigger        text NOT NULL CHECK (trigger IN ('manual', 'scheduled', 'seed')),
  status         text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'partial', 'failed')),
  started_at     timestamptz NOT NULL DEFAULT now(),
  finished_at    timestamptz,
  fetched        int NOT NULL DEFAULT 0,
  created        int NOT NULL DEFAULT 0,
  updated        int NOT NULL DEFAULT 0,
  deleted        int NOT NULL DEFAULT 0,
  skipped        int NOT NULL DEFAULT 0,
  error          text,
  log            jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX sync_runs_integration_idx ON sync_runs(integration_id, started_at DESC);
CREATE INDEX sync_runs_status_idx ON sync_runs(status, started_at DESC);

CREATE TABLE products (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id     uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  integration_id  uuid REFERENCES merchant_integrations(id) ON DELETE SET NULL,
  external_id     text NOT NULL,                 -- the merchant's own product id
  title           text NOT NULL,
  description     text NOT NULL DEFAULT '',
  product_url     text NOT NULL,
  image_url       text,
  brand_id        int REFERENCES brands(id),
  brand_name      text,
  category_slugs  text[] NOT NULL DEFAULT '{}',
  gender          text CHECK (gender IN ('men', 'women', 'kids', 'unisex')),
  colours         text[] NOT NULL DEFAULT '{}',
  sizes           text[] NOT NULL DEFAULT '{}',
  materials       text[] NOT NULL DEFAULT '{}',
  style_tags      text[] NOT NULL DEFAULT '{}',
  price_minor     int NOT NULL CHECK (price_minor >= 0),
  compare_at_minor int CHECK (compare_at_minor >= 0),
  currency        char(3) NOT NULL,
  country         char(2) NOT NULL REFERENCES countries(code),
  in_stock        boolean,                       -- NULL = unknown; never assumed
  -- How much the stock figure can be trusted: 'feed' (merchant feed at last sync), 'unknown'.
  availability_confidence text NOT NULL DEFAULT 'unknown' CHECK (availability_confidence IN ('live_api', 'feed', 'crawl', 'unknown')),
  visibility      text NOT NULL DEFAULT 'visible' CHECK (visibility IN ('visible', 'hidden_by_merchant', 'hidden_by_admin')),
  moderation_note text,
  is_demo         boolean NOT NULL DEFAULT false,
  last_synced_at  timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  search_vector   tsvector,
  UNIQUE (merchant_id, external_id)
);
CREATE INDEX products_search_idx ON products USING gin (search_vector);
CREATE INDEX products_title_trgm ON products USING gin (lower(title) gin_trgm_ops);
CREATE INDEX products_filter_idx ON products(country, visibility, price_minor);
CREATE INDEX products_merchant_idx ON products(merchant_id);
CREATE INDEX products_colours_idx ON products USING gin (colours);
CREATE INDEX products_categories_idx ON products USING gin (category_slugs);
CREATE INDEX products_sizes_idx ON products USING gin (sizes);

CREATE TABLE product_variants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  external_id   text NOT NULL,
  title         text,
  sku           text,
  size          text,
  colour        text,
  price_minor   int NOT NULL CHECK (price_minor >= 0),
  in_stock      boolean,
  inventory_quantity int,
  UNIQUE (product_id, external_id)
);

-- Additional structured attributes (fit, sleeve length, waterproof, ...).
CREATE TABLE product_attributes (
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name       text NOT NULL,
  value      text NOT NULL,
  PRIMARY KEY (product_id, name, value)
);

-- Point-in-time stock / price observations, so changes are auditable.
CREATE TABLE inventory_snapshots (
  id          bigserial PRIMARY KEY,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sync_run_id uuid REFERENCES sync_runs(id) ON DELETE SET NULL,
  in_stock    boolean,
  price_minor int,
  captured_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inventory_snapshots_product_idx ON inventory_snapshots(product_id, captured_at DESC);

-- ---------------------------------------------------------------- analytics (no personal data)
CREATE TABLE search_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query         text NOT NULL,
  parsed        jsonb NOT NULL DEFAULT '{}'::jsonb,
  country       char(2),
  postal_area   text,           -- outward code only
  result_merchants int NOT NULL DEFAULT 0,
  result_products  int NOT NULL DEFAULT 0,
  engine        text NOT NULL,
  took_ms       int,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX search_events_created_idx ON search_events(created_at DESC);

CREATE TABLE search_impressions (
  search_event_id uuid NOT NULL REFERENCES search_events(id) ON DELETE CASCADE,
  merchant_id     uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  position        int NOT NULL,
  sponsored       boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (search_event_id, merchant_id)
);
CREATE INDEX search_impressions_merchant_idx ON search_impressions(merchant_id, created_at DESC);

CREATE TABLE profile_views (
  id          bigserial PRIMARY KEY,
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profile_views_merchant_idx ON profile_views(merchant_id, created_at DESC);

CREATE TABLE referral_clicks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id     uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  product_id      uuid REFERENCES products(id) ON DELETE SET NULL,
  search_event_id uuid REFERENCES search_events(id) ON DELETE SET NULL,
  source          text NOT NULL CHECK (source IN ('search_result', 'profile', 'product_preview', 'sponsored')),
  destination_url text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX referral_clicks_merchant_idx ON referral_clicks(merchant_id, created_at DESC);

-- ---------------------------------------------------------------- monetisation
CREATE TABLE plans (
  code          text NOT NULL CHECK (code IN ('free', 'standard', 'premium')),
  currency      char(3) NOT NULL,
  monthly_minor int NOT NULL CHECK (monthly_minor >= 0),
  stripe_price_id text,
  features      text[] NOT NULL DEFAULT '{}',
  active        boolean NOT NULL DEFAULT true,
  PRIMARY KEY (code, currency)
);
INSERT INTO plans (code, currency, monthly_minor, features) VALUES
  ('free', 'GBP', 0, '{"Basic listing","Website discovery","Limited analytics (7 days)"}'),
  ('free', 'USD', 0, '{"Basic listing","Website discovery","Limited analytics (7 days)"}'),
  ('standard', 'GBP', 1900, '{"Enhanced visibility","Product catalogue integration","30-day analytics"}'),
  ('standard', 'USD', 2400, '{"Enhanced visibility","Product catalogue integration","30-day analytics"}'),
  ('premium', 'GBP', 3900, '{"Advanced analytics (90 days)","Promotional tools","Enhanced integrations","Priority sync"}'),
  ('premium', 'USD', 4900, '{"Advanced analytics (90 days)","Promotional tools","Enhanced integrations","Priority sync"}');

CREATE TABLE subscriptions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id        uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  plan               text NOT NULL,
  currency           char(3) NOT NULL,
  status             text NOT NULL CHECK (status IN ('incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid')),
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  current_period_end timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_merchant_idx ON subscriptions(merchant_id);

CREATE TABLE sponsored_placements (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id   uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  country       char(2) NOT NULL REFERENCES countries(code),
  category_slugs text[] NOT NULL DEFAULT '{}',   -- empty = any query
  keywords      text[] NOT NULL DEFAULT '{}',
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  budget_minor  int NOT NULL DEFAULT 0,
  currency      char(3) NOT NULL,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  created_by    uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX sponsored_active_idx ON sponsored_placements(country, status, starts_at, ends_at);

-- ---------------------------------------------------------------- trust and safety
CREATE TABLE listing_reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid REFERENCES merchants(id) ON DELETE CASCADE,
  product_id  uuid REFERENCES products(id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('counterfeit', 'misleading', 'wrong_price', 'broken_link', 'offensive', 'scam', 'other')),
  details     text CHECK (length(details) <= 2000),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'actioned', 'dismissed')),
  resolved_by uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (merchant_id IS NOT NULL OR product_id IS NOT NULL)
);

CREATE TABLE audit_logs (
  id          bigserial PRIMARY KEY,
  actor_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_role  text,
  action      text NOT NULL,
  target_type text,
  target_id   text,
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC);
CREATE INDEX audit_logs_target_idx ON audit_logs(target_type, target_id);
