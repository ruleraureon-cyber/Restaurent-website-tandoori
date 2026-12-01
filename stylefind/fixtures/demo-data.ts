/*
 * DEMO DATA — fictional retailers for development and tests only. Every merchant is flagged is_demo,
 * labelled "(Demo)" in its name, and served from a demo storefront on <slug>.localhost. Seeding is
 * refused when APP_ENV=production. Images are generated placeholders marked "DEMO".
 */
export type DemoItem = {
  title: string; type: string; colours: string[]; sizes: string[]; price: number; compareAt?: number; tags?: string[];
  outOfStock?: string[]; description?: string;
};
export type DemoStore = { name: string; address: string; city: string; region?: string; postcode: string; lat: number; lng: number; collection: boolean };
export type DemoMerchant = {
  slug: string; name: string; country: "GB" | "US"; type: "physical" | "online" | "hybrid"; tier: "budget" | "mid" | "premium" | "luxury";
  description: string; categories: string[]; styleTags: string[]; brand: string; plan?: "free" | "standard" | "premium";
  stores: DemoStore[];
  delivery: { kind: "local_delivery" | "national_shipping" | "international_shipping" | "store_collection"; country: "GB" | "US"; min?: number; max?: number; price?: number; freeOver?: number; radiusKm?: number; verified: boolean }[];
  items: DemoItem[];
  rating?: { value: number; count: number; source: string; url: string };
};

const S = ["XS", "S", "M", "L", "XL"];
const UK_SHOE = ["6", "7", "8", "9", "10", "11"];
const US_SHOE = ["7", "8", "9", "10", "11", "12"];

export const DEMO_MERCHANTS: DemoMerchant[] = [
  {
    slug: "northlane-outfitters-demo", name: "Northlane Outfitters (Demo)", country: "GB", type: "hybrid", tier: "mid", brand: "Northlane",
    description: "Demo retailer: everyday menswear and womenswear with a flagship shop in Manchester.", categories: ["mens", "womens", "casualwear", "winterwear"], styleTags: ["classic", "outdoor"],
    stores: [{ name: "Northlane Manchester (Demo)", address: "12 Example Street", city: "Manchester", postcode: "M1 1AA", lat: 53.4794, lng: -2.2453, collection: true }],
    delivery: [{ kind: "national_shipping", country: "GB", min: 1, max: 1, price: 495, freeOver: 7500, verified: true }, { kind: "store_collection", country: "GB", verified: true }],
    plan: "standard",
    items: [
      { title: "Men's Slim Black Chino Trousers", type: "Trousers", colours: ["Black"], sizes: ["28", "30", "32", "34", "36"], price: 45, tags: ["mens", "cotton"] },
      { title: "Men's Navy Wool Overcoat", type: "Coats", colours: ["Navy"], sizes: S, price: 149, compareAt: 189, tags: ["mens", "winter"] },
      { title: "Women's Waterproof Rain Jacket", type: "Jackets", colours: ["Yellow", "Black"], sizes: S, price: 79, tags: ["womens", "waterproof"] },
      { title: "Men's Oversized White T-Shirt", type: "T-Shirts", colours: ["White"], sizes: S, price: 18, tags: ["mens", "oversized", "cotton"] },
      { title: "Women's Grey Merino Jumper", type: "Knitwear", colours: ["Grey"], sizes: S, price: 59, tags: ["womens"] },
      { title: "Men's Black Leather Biker Jacket", type: "Jackets", colours: ["Black"], sizes: ["S", "M", "L", "XL"], price: 95, compareAt: 140, tags: ["mens", "leather"] },
      { title: "Women's Wide-Leg Black Trousers", type: "Trousers", colours: ["Black"], sizes: ["8", "10", "12", "14", "16"], price: 39, tags: ["womens", "wide leg"] },
      { title: "Unisex Chelsea Boots", type: "Boots", colours: ["Brown", "Black"], sizes: UK_SHOE, price: 89, tags: ["suede"], outOfStock: ["11"] },
    ],
    rating: { value: 4.6, count: 212, source: "Demo review source", url: "https://example.com/reviews/northlane-demo" },
  },
  {
    slug: "kestrel-athletic-demo", name: "Kestrel Athletic (Demo)", country: "GB", type: "online", tier: "mid", brand: "Kestrel",
    description: "Demo online-only sportswear brand: running, gym and training kit.", categories: ["sportswear", "shoes", "mens", "womens"], styleTags: ["performance"],
    stores: [], plan: "premium",
    delivery: [{ kind: "national_shipping", country: "GB", min: 2, max: 3, price: 399, freeOver: 5000, verified: true }, { kind: "international_shipping", country: "US", min: 5, max: 8, price: 1500, verified: true }],
    items: [
      { title: "Kestrel Pace Running Trainers", type: "Trainers", colours: ["White", "Blue"], sizes: UK_SHOE, price: 85, tags: ["unisex", "running"] },
      { title: "Kestrel Trail Trainers", type: "Trainers", colours: ["Black", "Green"], sizes: UK_SHOE, price: 95, tags: ["unisex", "waterproof"] },
      { title: "Women's High-Waisted Gym Leggings", type: "Leggings", colours: ["Black", "Navy"], sizes: S, price: 35, tags: ["womens", "high waisted"] },
      { title: "Men's Training Joggers", type: "Joggers", colours: ["Grey", "Black"], sizes: S, price: 40, tags: ["mens"] },
      { title: "Lightweight Running Shell Jacket", type: "Jackets", colours: ["Orange"], sizes: S, price: 70, tags: ["unisex", "water resistant"] },
      { title: "Men's Performance T-Shirt", type: "T-Shirts", colours: ["Black", "White"], sizes: S, price: 22, tags: ["mens"] },
    ],
  },
  {
    slug: "little-wren-kids-demo", name: "Little Wren Kids (Demo)", country: "GB", type: "physical", tier: "budget", brand: "Little Wren",
    description: "Demo children's clothing shop in Brighton.", categories: ["kids", "casualwear"], styleTags: ["playful"],
    stores: [{ name: "Little Wren Brighton (Demo)", address: "4 Sample Lane", city: "Brighton", postcode: "BN1 1AA", lat: 50.8225, lng: -0.1372, collection: true }],
    delivery: [{ kind: "local_delivery", country: "GB", min: 1, max: 1, price: 300, radiusKm: 15, verified: true }, { kind: "store_collection", country: "GB", verified: true }],
    items: [
      { title: "Kids' Yellow Raincoat", type: "Coats", colours: ["Yellow"], sizes: ["2-3Y", "4-5Y", "6-7Y", "8-9Y"], price: 22, tags: ["kids", "waterproof"] },
      { title: "Children's Striped Cotton T-Shirt", type: "T-Shirts", colours: ["Blue", "White"], sizes: ["2-3Y", "4-5Y", "6-7Y"], price: 8, tags: ["kids"] },
      { title: "Kids' Denim Jeans", type: "Jeans", colours: ["Blue"], sizes: ["4-5Y", "6-7Y", "8-9Y", "10-11Y"], price: 14, tags: ["kids"] },
      { title: "Kids' Puffer Jacket", type: "Coats", colours: ["Navy", "Pink"], sizes: ["4-5Y", "6-7Y", "8-9Y"], price: 28, tags: ["kids", "winter"] },
      { title: "Kids' Wellington Boots", type: "Boots", colours: ["Green"], sizes: ["8", "9", "10", "11", "12"], price: 12, tags: ["kids"] },
    ],
  },
  {
    slug: "savile-and-thread-demo", name: "Savile & Thread (Demo)", country: "GB", type: "physical", tier: "luxury", brand: "Savile & Thread",
    description: "Demo tailor and formalwear house in central London.", categories: ["formalwear", "luxury", "mens"], styleTags: ["tailored"],
    stores: [{ name: "Savile & Thread Mayfair (Demo)", address: "1 Demo Row", city: "London", postcode: "W1S 3AA", lat: 51.5112, lng: -0.1415, collection: true }],
    delivery: [{ kind: "store_collection", country: "GB", verified: true }, { kind: "national_shipping", country: "GB", min: 3, max: 5, price: 0, verified: true }],
    items: [
      { title: "Navy Wool Two-Piece Suit", type: "Suits", colours: ["Navy"], sizes: ["38R", "40R", "42R", "44R"], price: 850, tags: ["mens", "wool", "tailored"] },
      { title: "Charcoal Wool Blazer", type: "Blazers", colours: ["Grey"], sizes: ["38R", "40R", "42R"], price: 520, tags: ["mens"] },
      { title: "Silk Tie", type: "Ties", colours: ["Red", "Navy"], sizes: [], price: 95, tags: ["silk"] },
      { title: "Black Leather Oxford Shoes", type: "Shoes", colours: ["Black"], sizes: UK_SHOE, price: 395, tags: ["mens", "leather"] },
    ],
  },
  {
    slug: "brick-lane-threads-demo", name: "Brick Lane Threads (Demo)", country: "GB", type: "hybrid", tier: "budget", brand: "BLT",
    description: "Demo streetwear and vintage shop in East London.", categories: ["streetwear", "casualwear", "mens", "womens"], styleTags: ["vintage", "streetwear"],
    stores: [{ name: "Brick Lane Threads (Demo)", address: "99 Placeholder Street", city: "London", postcode: "E1 6AA", lat: 51.5205, lng: -0.0718, collection: false }],
    delivery: [{ kind: "national_shipping", country: "GB", min: 2, max: 4, price: 350, verified: true }],
    items: [
      { title: "Oversized Black Hoodie", type: "Hoodies", colours: ["Black"], sizes: S, price: 35, tags: ["unisex", "oversized"] },
      { title: "Vintage Denim Jacket", type: "Jackets", colours: ["Blue"], sizes: ["S", "M", "L"], price: 42, tags: ["unisex", "vintage", "denim"] },
      { title: "Graphic Print T-Shirt", type: "T-Shirts", colours: ["White"], sizes: S, price: 16, tags: ["unisex", "graphic"] },
      { title: "Cargo Trousers", type: "Trousers", colours: ["Green", "Black"], sizes: ["28", "30", "32", "34"], price: 30, tags: ["unisex"] },
      { title: "Bucket Hat", type: "Hats", colours: ["Black", "Beige"], sizes: [], price: 15, tags: ["unisex"] },
    ],
  },
  {
    slug: "hudson-row-demo", name: "Hudson Row (Demo)", country: "US", type: "hybrid", tier: "luxury", brand: "Hudson Row",
    description: "Demo designer womenswear boutique in Manhattan.", categories: ["womens", "luxury", "formalwear"], styleTags: ["designer"],
    stores: [{ name: "Hudson Row SoHo (Demo)", address: "10 Sample Ave", city: "New York", region: "NY", postcode: "10012", lat: 40.7233, lng: -73.9985, collection: true }],
    delivery: [{ kind: "local_delivery", country: "US", min: 0, max: 1, price: 2500, radiusKm: 20, verified: true }, { kind: "national_shipping", country: "US", min: 2, max: 4, price: 0, verified: true }, { kind: "store_collection", country: "US", verified: true }],
    plan: "premium",
    items: [
      { title: "Silk Slip Midi Dress", type: "Dresses", colours: ["Black", "Green"], sizes: ["0", "2", "4", "6", "8", "10"], price: 495, tags: ["womens", "silk"] },
      { title: "Cashmere Wrap Coat", type: "Coats", colours: ["Beige"], sizes: ["XS", "S", "M", "L"], price: 1250, tags: ["womens", "winter"] },
      { title: "Women's Black Leather Jacket", type: "Jackets", colours: ["Black"], sizes: ["XS", "S", "M", "L"], price: 890, tags: ["womens", "leather"] },
      { title: "Leather Tote Bag", type: "Bags", colours: ["Brown", "Black"], sizes: [], price: 650, tags: ["leather"] },
    ],
    rating: { value: 4.8, count: 96, source: "Demo review source", url: "https://example.com/reviews/hudson-row-demo" },
  },
  {
    slug: "bodega-basics-demo", name: "Bodega Basics (Demo)", country: "US", type: "physical", tier: "budget", brand: "Bodega Basics",
    description: "Demo affordable everyday clothing store in Brooklyn.", categories: ["mens", "womens", "kids", "casualwear"], styleTags: ["basics"],
    stores: [{ name: "Bodega Basics Williamsburg (Demo)", address: "200 Example St", city: "Brooklyn", region: "NY", postcode: "11211", lat: 40.7146, lng: -73.9566, collection: true }],
    delivery: [{ kind: "store_collection", country: "US", verified: true }],
    items: [
      { title: "Men's White Crew Neck Tee 3-Pack", type: "T-Shirts", colours: ["White"], sizes: S, price: 19, tags: ["mens", "cotton"] },
      { title: "Women's Black Straight Leg Pants", type: "Pants", colours: ["Black"], sizes: ["2", "4", "6", "8", "10", "12"], price: 24, tags: ["womens"] },
      { title: "Kids' Graphic Hoodie", type: "Hoodies", colours: ["Red"], sizes: ["4", "6", "8", "10", "12"], price: 15, tags: ["kids"] },
      { title: "Men's Gray Sweatpants", type: "Sweatpants", colours: ["Gray"], sizes: S, price: 18, tags: ["mens"] },
      { title: "Unisex Knit Beanie", type: "Hats", colours: ["Black", "Navy"], sizes: [], price: 9, tags: ["winter"] },
    ],
  },
  {
    slug: "pacific-drift-demo", name: "Pacific Drift (Demo)", country: "US", type: "online", tier: "mid", brand: "Pacific Drift",
    description: "Demo online surf and summer brand from California.", categories: ["summerwear", "casualwear", "mens", "womens"], styleTags: ["surf", "sustainable"],
    stores: [],
    delivery: [{ kind: "national_shipping", country: "US", min: 3, max: 5, price: 600, freeOver: 7500, verified: true }],
    items: [
      { title: "Men's Board Shorts", type: "Swimwear", colours: ["Blue", "Orange"], sizes: ["28", "30", "32", "34", "36"], price: 48, tags: ["mens", "recycled"] },
      { title: "Women's Linen Button-Down Shirt", type: "Shirts", colours: ["White", "Blue"], sizes: S, price: 58, tags: ["womens", "linen"] },
      { title: "Organic Cotton Oversized Tee", type: "T-Shirts", colours: ["White", "Green"], sizes: S, price: 32, tags: ["unisex", "organic cotton", "oversized"] },
      { title: "Recycled Fleece Pullover", type: "Sweaters", colours: ["Beige"], sizes: S, price: 78, tags: ["unisex", "fleece"] },
      { title: "Canvas Sneakers", type: "Sneakers", colours: ["White"], sizes: US_SHOE, price: 55, tags: ["unisex"] },
    ],
  },
  {
    slug: "windy-city-outerwear-demo", name: "Windy City Outerwear (Demo)", country: "US", type: "hybrid", tier: "premium", brand: "Windy City",
    description: "Demo cold-weather specialist in Chicago.", categories: ["winterwear", "mens", "womens"], styleTags: ["outdoor"],
    stores: [{ name: "Windy City Loop (Demo)", address: "5 Example Blvd", city: "Chicago", region: "IL", postcode: "60603", lat: 41.8806, lng: -87.6278, collection: true }],
    delivery: [{ kind: "national_shipping", country: "US", min: 1, max: 1, price: 1800, verified: true }, { kind: "national_shipping", country: "US", min: 4, max: 6, price: 0, verified: true }, { kind: "store_collection", country: "US", verified: true }],
    items: [
      { title: "Women's Down Parka", type: "Parkas", colours: ["Black", "Green"], sizes: ["XS", "S", "M", "L", "XL"], price: 349, tags: ["womens", "insulated", "waterproof"] },
      { title: "Men's Insulated Waterproof Jacket", type: "Jackets", colours: ["Navy", "Red"], sizes: S, price: 289, tags: ["mens", "waterproof", "insulated"] },
      { title: "Merino Wool Gloves", type: "Gloves", colours: ["Gray"], sizes: ["S", "M", "L"], price: 45, tags: ["wool"] },
      { title: "Men's Black Leather Jacket", type: "Jackets", colours: ["Black"], sizes: S, price: 420, tags: ["mens", "leather"] },
    ],
  },
  {
    slug: "pending-boutique-demo", name: "Pending Boutique (Demo)", country: "GB", type: "online", tier: "mid", brand: "Pending",
    description: "Demo merchant awaiting approval — must never appear in customer search.", categories: ["womens"], styleTags: [],
    stores: [], delivery: [],
    items: [{ title: "Black Trousers That Must Not Appear", type: "Trousers", colours: ["Black"], sizes: S, price: 20, tags: ["womens"] }],
  },
];

/** Builds Shopify storefront-format JSON for a demo merchant (what /products.json returns). */
export function demoShopifyProducts(m: DemoMerchant) {
  return m.items.map((it, i) => {
    const id = 1000 + i;
    const handle = it.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const colours = it.colours.length ? it.colours : ["Default"];
    const sizes = it.sizes.length ? it.sizes : ["One size"];
    const variants = colours.flatMap((c, ci) => sizes.map((s, si) => ({
      id: id * 1000 + ci * 100 + si, title: `${c} / ${s}`, price: it.price.toFixed(2), compare_at_price: it.compareAt ? it.compareAt.toFixed(2) : null,
      available: !(it.outOfStock ?? []).includes(s), option1: c, option2: s, option3: null, sku: `${handle}-${ci}-${si}`,
    })));
    const kind = it.type.toLowerCase().replace(/[^a-z]/g, "");
    return {
      id, title: it.title, handle, vendor: m.brand, product_type: it.type, tags: it.tags ?? [],
      body_html: `<p>${it.description ?? `${it.title} from ${m.name}. Demo product for development; not a real listing.`}</p>`,
      variants, options: [{ name: "Colour", values: colours }, { name: "Size", values: sizes }],
      images: [{ src: `/demo-img/${kind}/${encodeURIComponent(colours[0].toLowerCase())}.svg` }],
    };
  });
}
