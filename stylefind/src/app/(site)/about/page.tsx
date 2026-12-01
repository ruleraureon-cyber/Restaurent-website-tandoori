export const metadata = { title: "How STYLEFIND works" };
export default function About() {
  return (
    <article className="wrap max-w-3xl py-12 [&_h2]:display [&_h2]:mt-12 [&_h2]:text-4xl [&_p]:mt-4 [&_p]:text-ink-2 [&_li]:mt-2 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-ink-2">
      <h1 className="display text-6xl">How STYLEFIND works</h1>
      <p className="text-lg">STYLEFIND is a search engine for clothing sold by independent shops and fashion brands in the UK and USA. We don&apos;t sell anything. When you find something, we send you to the retailer&apos;s own website to buy it.</p>
      <h2>Where the information comes from</h2>
      <ul>
        <li><strong>Retailers</strong> register, prove they own their website, and connect their own product catalogue (Shopify, WooCommerce, Magento, product feeds or our JSON format).</li>
        <li><strong>Prices and stock</strong> come from that catalogue and show when they were last updated. They can change between updates, so the retailer&apos;s website is always the final word.</li>
        <li><strong>Delivery and collection</strong> details are only shown when the retailer has confirmed them. If they haven&apos;t, we say “delivery information unavailable”. A shop being near you doesn&apos;t mean it delivers to you.</li>
        <li><strong>Ratings</strong> are only shown with a link to their source.</li>
      </ul>
      <h2 id="ranking">How results are ranked</h2>
      <p>Results are grouped by retailer. We rank by how well a retailer&apos;s products match your search (words in titles, brand, colour, size, category, price), how complete and current their product information is, and, if you share a location, how close their nearest shop is. You can re-sort by distance, fastest confirmed delivery, lowest price, rating or newest.</p>
      <p>Retailers can pay for a <strong>sponsored placement</strong>. Sponsored results are labelled “Sponsored”, appear above the organic results, are limited to one per search, and only appear if the retailer also has products matching your search. Paying never changes the organic order.</p>
      <h2>Your privacy</h2>
      <p>You don&apos;t need an account. Your country and the location you choose are stored in cookies on your device. We record searches and clicks without any identifier that links them to you, to improve results and to show retailers aggregate statistics.</p>
      <h2>AI</h2>
      <p>Most searches are understood by fast, rule-based software. For unusual phrasings we may use an AI model to rephrase your search into shopping terms. It never invents products, prices, stock or delivery; results always come from retailers&apos; real catalogues.</p>
    </article>
  );
}
