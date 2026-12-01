/*
 * Fashion vocabulary for the query parser: UK/US synonyms, product types and the categories they
 * imply, colours, materials, styles, sizes. Kept as data so it can be extended without code changes
 * and mirrored into Meilisearch synonyms.
 */

/** Product-type groups. The first entry is canonical; all entries are treated as equivalent search terms. */
export const PRODUCT_TYPES: { terms: string[]; categories: string[] }[] = [
  { terms: ["trousers", "trouser", "pants", "slacks", "chinos"], categories: [] },
  { terms: ["jeans", "denim jeans"], categories: ["casualwear"] },
  { terms: ["t-shirt", "t-shirts", "tshirt", "tshirts", "tee", "tees", "t shirt", "t shirts"], categories: ["casualwear"] },
  { terms: ["shirt", "shirts", "button-down", "oxford shirt"], categories: [] },
  { terms: ["blouse", "blouses"], categories: ["womens"] },
  { terms: ["jumper", "jumpers", "sweater", "sweaters", "pullover", "knitwear", "cardigan"], categories: ["winterwear"] },
  { terms: ["hoodie", "hoodies", "hooded sweatshirt", "sweatshirt", "sweatshirts"], categories: ["casualwear", "streetwear"] },
  { terms: ["jacket", "jackets"], categories: [] },
  { terms: ["coat", "coats", "overcoat", "parka", "parkas", "puffer", "puffer jacket", "down jacket", "anorak"], categories: ["winterwear"] },
  { terms: ["raincoat", "rain jacket", "mac", "waterproof jacket", "shell jacket"], categories: [] },
  { terms: ["blazer", "blazers", "sport coat"], categories: ["formalwear"] },
  { terms: ["suit", "suits", "tuxedo", "dinner suit"], categories: ["formalwear"] },
  { terms: ["dress", "dresses", "gown", "gowns"], categories: ["womens"] },
  { terms: ["skirt", "skirts"], categories: ["womens"] },
  { terms: ["shorts"], categories: ["summerwear"] },
  { terms: ["leggings", "tights"], categories: [] },
  { terms: ["joggers", "sweatpants", "trackpants", "track pants", "tracksuit bottoms"], categories: ["sportswear"] },
  { terms: ["tracksuit", "tracksuits"], categories: ["sportswear"] },
  { terms: ["trainers", "trainer", "sneakers", "sneaker", "running shoes", "kicks"], categories: ["shoes"] },
  { terms: ["boots", "boot", "chelsea boots", "ankle boots"], categories: ["shoes"] },
  { terms: ["shoes", "shoe", "footwear", "loafers", "brogues", "oxfords"], categories: ["shoes"] },
  { terms: ["heels", "high heels", "pumps", "stilettos"], categories: ["shoes", "womens"] },
  { terms: ["sandals", "sandal", "flip flops", "sliders", "slides"], categories: ["shoes", "summerwear"] },
  { terms: ["bag", "bags", "handbag", "handbags", "purse", "tote", "backpack", "rucksack"], categories: ["accessories"] },
  { terms: ["scarf", "scarves"], categories: ["accessories", "winterwear"] },
  { terms: ["hat", "hats", "cap", "caps", "beanie", "beanies"], categories: ["accessories"] },
  { terms: ["belt", "belts"], categories: ["accessories"] },
  { terms: ["sunglasses", "shades"], categories: ["accessories", "summerwear"] },
  { terms: ["jewellery", "jewelry", "necklace", "earrings", "bracelet"], categories: ["accessories"] },
  { terms: ["watch", "watches"], categories: ["accessories"] },
  { terms: ["tie", "ties", "bow tie"], categories: ["formalwear", "accessories"] },
  { terms: ["swimwear", "swimsuit", "swimming costume", "bikini", "swim shorts", "trunks"], categories: ["summerwear"] },
  { terms: ["gloves", "mittens"], categories: ["accessories", "winterwear"] },
  { terms: ["socks"], categories: ["accessories"] },
  { terms: ["pyjamas", "pajamas", "loungewear"], categories: [] },
  { terms: ["gilet", "vest", "bodywarmer"], categories: [] },
];

/**
 * Broader matches: searching for the key also accepts these product types (shoppers say "winter jacket"
 * for parkas and coats). Applied one way only, so a search for "parka" stays specific.
 */
export const RELATED_TYPES: Record<string, string[]> = {
  jacket: ["coat", "raincoat", "blazer"],
  coat: ["jacket", "raincoat"],
  trainers: ["shoes"],
  jumper: ["hoodie"],
  joggers: ["leggings"],
};

export const CATEGORY_WORDS: Record<string, string> = {
  sportswear: "sportswear", activewear: "sportswear", gym: "sportswear", athleisure: "sportswear", running: "sportswear",
  streetwear: "streetwear", street: "streetwear", skate: "streetwear",
  luxury: "luxury", designer: "luxury",
  formal: "formalwear", formalwear: "formalwear", wedding: "formalwear", office: "formalwear", workwear: "formalwear",
  casual: "casualwear", casualwear: "casualwear",
  winter: "winterwear", winterwear: "winterwear", warm: "winterwear",
  summer: "summerwear", summerwear: "summerwear", holiday: "summerwear", beach: "summerwear",
  accessories: "accessories", shoes: "shoes", footwear: "shoes",
};

export const GENDER_WORDS: Record<string, "men" | "women" | "kids"> = {
  men: "men", "men's": "men", mens: "men", man: "men", male: "men", "man's": "men", gents: "men", "gent's": "men", boys: "kids", boy: "kids",
  women: "women", "women's": "women", womens: "women", woman: "women", female: "women", ladies: "women", "ladies'": "women", lady: "women", "woman's": "women",
  girls: "kids", girl: "kids", kids: "kids", "kids'": "kids", kid: "kids", children: "kids", "children's": "kids", childrens: "kids", child: "kids",
  baby: "kids", babies: "kids", toddler: "kids", toddlers: "kids", junior: "kids", youth: "kids",
};

/** Canonical colour -> words that mean it. */
export const COLOURS: Record<string, string[]> = {
  black: ["black", "jet black", "onyx"], white: ["white", "off-white", "off white", "ivory", "cream", "ecru"],
  grey: ["grey", "gray", "charcoal", "slate", "heather grey"], navy: ["navy", "navy blue", "midnight"],
  blue: ["blue", "cobalt", "sky blue", "light blue", "royal blue", "denim blue"], red: ["red", "scarlet", "crimson", "burgundy", "maroon", "wine"],
  green: ["green", "olive", "khaki", "forest green", "sage", "emerald"], yellow: ["yellow", "mustard"], orange: ["orange", "rust"],
  pink: ["pink", "blush", "rose", "fuchsia"], purple: ["purple", "lilac", "lavender", "violet"], brown: ["brown", "tan", "camel", "chocolate", "beige", "taupe", "stone"],
  gold: ["gold"], silver: ["silver"], multi: ["multicolour", "multicolor", "print", "patterned"],
};

export const MATERIALS: Record<string, string[]> = {
  leather: ["leather", "faux leather", "vegan leather"], suede: ["suede"], denim: ["denim"], cotton: ["cotton", "organic cotton"],
  linen: ["linen"], wool: ["wool", "merino", "cashmere"], silk: ["silk", "satin"], polyester: ["polyester"], fleece: ["fleece"],
  "gore-tex": ["gore-tex", "goretex"], down: ["down-filled", "goose down"], corduroy: ["corduroy"],
};

export const STYLES: Record<string, string[]> = {
  oversized: ["oversized", "oversize", "baggy", "relaxed fit", "loose"], slim: ["slim", "slim fit", "skinny", "fitted", "tailored"],
  waterproof: ["waterproof", "water resistant", "water-resistant", "rainproof"], vintage: ["vintage", "retro", "second hand", "secondhand", "preloved", "pre-loved"],
  sustainable: ["sustainable", "eco", "ethical", "organic", "recycled"], cropped: ["cropped", "crop"], "wide-leg": ["wide leg", "wide-leg"],
  "high-waisted": ["high waisted", "high-waisted"], plain: ["plain", "basic", "essential"], graphic: ["graphic", "logo"], insulated: ["insulated", "padded", "quilted"],
};

export const TIER_WORDS: Record<string, "budget" | "mid" | "premium" | "luxury"> = {
  cheap: "budget", affordable: "budget", budget: "budget", inexpensive: "budget", bargain: "budget", value: "budget",
  luxury: "luxury", designer: "luxury", "high-end": "luxury", "high end": "luxury", premium: "premium",
};

export const LETTER_SIZES: Record<string, string> = {
  xxs: "XXS", xs: "XS", "extra small": "XS", s: "S", small: "S", m: "M", medium: "M", l: "L", large: "L",
  xl: "XL", "extra large": "XL", xxl: "XXL", "2xl": "XXL", xxxl: "XXXL", "3xl": "XXXL",
};

/** Words that carry no product meaning in a fashion search. */
export const STOPWORDS = new Set([
  "a", "an", "the", "for", "with", "and", "or", "of", "in", "on", "at", "to", "my", "me", "i", "im", "i'm", "want", "need", "looking",
  "find", "show", "some", "any", "that", "which", "is", "are", "be", "can", "get", "buy", "please", "pair", "pairs", "something", "new",
  "clothes", "clothing", "fashion", "apparel", "wear", "outfit", "outfits", "items", "item", "stuff", "good", "nice", "best", "great",
]);

/** Words that indicate the customer is looking for shops rather than a product. */
export const MERCHANT_WORDS = new Set(["store", "stores", "shop", "shops", "boutique", "boutiques", "brand", "brands", "retailer", "retailers", "outlet", "outlets", "website", "websites"]);
