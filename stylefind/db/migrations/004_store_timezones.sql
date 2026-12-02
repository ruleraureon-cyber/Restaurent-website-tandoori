-- Each store keeps its IANA time zone so "open now" is computed in the shop's local time.
SELECT set_config('app.role', 'system', true);  -- RLS is FORCEd: backfills run as the system role
ALTER TABLE store_locations ADD COLUMN IF NOT EXISTS timezone text;
UPDATE store_locations SET timezone = CASE
  WHEN country = 'GB' THEN 'Europe/London'
  WHEN lng < -114.5 THEN 'America/Los_Angeles'
  WHEN lng < -101.5 THEN 'America/Denver'
  WHEN lng < -86.5  THEN 'America/Chicago'
  ELSE 'America/New_York' END
WHERE timezone IS NULL;
ALTER TABLE store_locations ALTER COLUMN timezone SET NOT NULL, ALTER COLUMN timezone SET DEFAULT 'Europe/London';
-- Fast lookup of in-stock variants by size ("your size in stock").
CREATE INDEX IF NOT EXISTS product_variants_size_stock_idx ON product_variants (product_id, upper(size)) WHERE in_stock;
