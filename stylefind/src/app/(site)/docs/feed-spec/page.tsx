export const metadata = { title: "Merchant feed specification" };
const example = `{
  "products": [
    {
      "id": "SKU-1042",
      "title": "Women's Waterproof Rain Jacket",
      "description": "Seam-sealed, packable shell.",
      "url": "https://yourshop.com/products/rain-jacket",
      "image_url": "https://yourshop.com/images/rain-jacket.jpg",
      "brand": "Your Brand",
      "price": 79.00,
      "compare_at_price": 99.00,
      "currency": "GBP",
      "in_stock": true,
      "gender": "women",
      "colours": ["Yellow"],
      "sizes": ["XS", "S", "M", "L"],
      "materials": ["recycled polyester"],
      "tags": ["waterproof", "outerwear"],
      "category": "Jackets"
    }
  ]
}`;
export default function FeedSpec() {
  return (
    <article className="wrap max-w-3xl py-12">
      <h1 className="display text-5xl">Product feed specification</h1>
      <p className="mt-4 text-ink-2">Connect any of: Shopify, WooCommerce, Magento / Adobe Commerce, a Google Merchant Center CSV/TSV or XML feed (including Wix&apos;s), or the STYLEFIND JSON format below served from your own domain. Optionally protect it with a bearer token.</p>
      <h2 className="mt-10 text-xl font-semibold">JSON format</h2>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-paper-2 p-4 text-xs">{example}</pre>
      <h2 className="mt-10 text-xl font-semibold">Rules</h2>
      <ul className="mt-3 list-disc pl-5 text-sm text-ink-2 [&>li]:mt-2">
        <li><code>id</code>, <code>title</code>, <code>url</code>, <code>price</code> and <code>currency</code> are required. Product URLs must be on your verified domain.</li>
        <li>Omit <code>in_stock</code> if you don&apos;t know it; shoppers then see “stock unknown”. Never send a guess.</li>
        <li><code>gender</code>: men, women, kids or unisex. Sizes are free text (S, M, 10, 32R…).</li>
        <li>Products missing from a later sync are removed. As a safeguard, a sync that would remove more than half of a catalogue of over 20 products is paused for review.</li>
        <li>Feeds are fetched by <code>STYLEFIND-CatalogueSync/0.1</code> at the interval you choose (hourly to daily). Maximum feed size 15 MB.</li>
      </ul>
    </article>
  );
}
