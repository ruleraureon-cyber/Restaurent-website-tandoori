-- Search vectors, geographic helpers, optional PostGIS, and row-level security.

-- ---------------------------------------------------------------- full-text search
-- 'simple' keeps brand names and colours intact; unaccent folds "café" -> "cafe".
CREATE OR REPLACE FUNCTION sf_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT public.unaccent('public.unaccent', coalesce($1, '')) $$;

CREATE OR REPLACE FUNCTION products_search_vector_trg() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector :=
      setweight(to_tsvector('english', sf_unaccent(NEW.title)), 'A')
   || setweight(to_tsvector('simple',  sf_unaccent(coalesce(NEW.brand_name, ''))), 'A')
   || setweight(to_tsvector('simple',  array_to_string(NEW.colours || NEW.category_slugs || NEW.style_tags || NEW.materials, ' ')), 'B')
   || setweight(to_tsvector('simple',  coalesce(NEW.gender, '')), 'B')
   || setweight(to_tsvector('english', sf_unaccent(left(NEW.description, 2000))), 'D');
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER products_search_vector BEFORE INSERT OR UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION products_search_vector_trg();

CREATE OR REPLACE FUNCTION merchants_search_vector_trg() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector :=
      setweight(to_tsvector('simple',  sf_unaccent(NEW.business_name)), 'A')
   || setweight(to_tsvector('simple',  array_to_string(NEW.style_tags || NEW.category_slugs, ' ') || ' ' || coalesce(NEW.price_tier, '')), 'B')
   || setweight(to_tsvector('english', sf_unaccent(NEW.description)), 'C');
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER merchants_search_vector BEFORE INSERT OR UPDATE ON merchants
  FOR EACH ROW EXECUTE FUNCTION merchants_search_vector_trg();

-- ---------------------------------------------------------------- geography
-- Great-circle distance in km. Used when PostGIS is not installed (e.g. local development);
-- with PostGIS the app uses the geography column and ST_DWithin / ST_Distance instead.
CREATE OR REPLACE FUNCTION sf_distance_km(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
  RETURNS float8 LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT 6371.0088 * 2 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- PostGIS is used when the server provides it (Supabase, RDS, Neon all do).
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS postgis;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PostGIS not available on this server; falling back to sf_distance_km()';
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    EXECUTE 'ALTER TABLE store_locations ADD COLUMN IF NOT EXISTS geog geography(Point, 4326)
               GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED';
    EXECUTE 'CREATE INDEX IF NOT EXISTS store_locations_geog_idx ON store_locations USING gist (geog)';
  END IF;
END $$;

-- ---------------------------------------------------------------- row-level security
-- The application connects as a role that bypasses RLS only through these policies:
-- every request sets app.user_id and app.role via set_config() inside its transaction.
-- Merchant-scoped tables are only writable by members of that merchant (or admins).
CREATE OR REPLACE FUNCTION sf_current_user() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION sf_is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.role', true), '') IN ('admin', 'super_admin') $$;
CREATE OR REPLACE FUNCTION sf_is_system() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.role', true), '') = 'system' $$;
CREATE OR REPLACE FUNCTION sf_is_member(m uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM merchant_members WHERE merchant_id = m AND user_id = sf_current_user()) $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['store_locations', 'delivery_options', 'merchant_integrations', 'merchant_websites', 'products', 'subscriptions', 'sync_runs']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    -- Public read of catalogue data is filtered further in queries (approved merchants, visible products).
    EXECUTE format($p$CREATE POLICY %I ON %I FOR SELECT USING (true)$p$, t || '_read', t);
    EXECUTE format($p$CREATE POLICY %I ON %I FOR ALL
                     USING (sf_is_system() OR sf_is_admin() OR sf_is_member(merchant_id))
                     WITH CHECK (sf_is_system() OR sf_is_admin() OR sf_is_member(merchant_id))$p$, t || '_write', t);
  END LOOP;
END $$;
-- Integration credentials must never be readable outside the owning merchant / system.
DROP POLICY merchant_integrations_read ON merchant_integrations;
CREATE POLICY merchant_integrations_read ON merchant_integrations FOR SELECT
  USING (sf_is_system() OR sf_is_admin() OR sf_is_member(merchant_id));
DROP POLICY subscriptions_read ON subscriptions;
CREATE POLICY subscriptions_read ON subscriptions FOR SELECT
  USING (sf_is_system() OR sf_is_admin() OR sf_is_member(merchant_id));
DROP POLICY sync_runs_read ON sync_runs;
CREATE POLICY sync_runs_read ON sync_runs FOR SELECT
  USING (sf_is_system() OR sf_is_admin() OR sf_is_member(merchant_id));
