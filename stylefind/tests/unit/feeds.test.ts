import { describe, expect, it } from "vitest";
import { parseCsv, rowsToProducts, availabilityToBool } from "@/lib/integrations/csv";
import { parseXmlItems, xmlToProducts } from "@/lib/integrations/xml";
import { normaliseShopify, normaliseWoo } from "@/lib/integrations/platforms";
import { enrich, parsePrice } from "@/lib/integrations/enrich";

describe("CSV feeds", () => {
  it("parses quoted fields, embedded commas and newlines", () => {
    const rows = parseCsv('id,title,description\n1,"Tee, black","line1\nline2 ""quoted"""\n');
    expect(rows).toEqual([{ id: "1", title: "Tee, black", description: 'line1\nline2 "quoted"' }]);
  });
  it("groups variants and never claims unknown stock", () => {
    const csv = "id,item_group_id,title,link,image_link,price,sale_price,availability,brand,color,size,gender\n" +
      "a-s,a,Oversized Tee,https://shop.example/a,https://cdn.example/a.jpg,25.00 GBP,,in_stock,Acme,White,S,male\n" +
      "a-m,a,Oversized Tee,https://shop.example/a,https://cdn.example/a.jpg,25.00 GBP,20.00 GBP,out_of_stock,Acme,White,M,male\n" +
      "b,,Wool Scarf,https://shop.example/b,,15.00 GBP,,preorder,Acme,Grey,,\n";
    const w: string[] = [];
    const ps = rowsToProducts(parseCsv(csv), "GBP", w);
    expect(ps).toHaveLength(2);
    const tee = ps.find((p) => p.externalId === "a")!;
    expect(tee.sizes).toEqual(["S", "M"]);
    expect(tee.priceMinor).toBe(2000);
    expect(tee.compareAtMinor).toBe(2500);
    expect(tee.inStock).toBe(true);
    expect(tee.gender).toBe("men");
    expect(tee.styleTags).toContain("oversized");
    expect(ps.find((p) => p.externalId === "b")!.inStock).toBeNull();
  });
  it("availability words", () => {
    expect(availabilityToBool("in stock")).toBe(true);
    expect(availabilityToBool("out_of_stock")).toBe(false);
    expect(availabilityToBool("backorder")).toBeNull();
  });
});

describe("XML feeds", () => {
  const xml = `<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel>
    <item><g:id>x1</g:id><title><![CDATA[Navy Rain Jacket & Hood]]></title><link>https://shop.example/x1</link>
    <g:price>89.00 USD</g:price><g:availability>in stock</g:availability><g:brand>Acme</g:brand><g:color>Navy</g:color></item></channel></rss>`;
  it("reads Google Shopping items", () => {
    const rows = parseXmlItems(xml);
    expect(rows[0]).toMatchObject({ id: "x1", title: "Navy Rain Jacket & Hood", price: "89.00 USD" });
    const ps = xmlToProducts(xml, "USD", []);
    expect(ps[0]).toMatchObject({ priceMinor: 8900, currency: "USD", inStock: true, colours: ["navy"] });
  });
  it("rejects inline DTDs (entity expansion)", () => {
    expect(() => parseXmlItems('<!DOCTYPE x [<!ENTITY a "aaaa">]><rss></rss>')).toThrow();
  });
});

describe("platform normalisers", () => {
  it("Shopify storefront JSON", () => {
    const ps = normaliseShopify([{
      id: 7, title: "Women's Puffer Jacket", handle: "puffer", body_html: "<p>Warm <b>down</b>-filled</p>", vendor: "Acme", product_type: "Coats", tags: "winter, outerwear",
      variants: [{ id: 71, title: "Black / S", price: "120.00", compare_at_price: "150.00", available: false, option1: "Black", option2: "S", option3: null, sku: "P-S" },
        { id: 72, title: "Black / M", price: "120.00", compare_at_price: null, available: true, option1: "Black", option2: "M", option3: null, sku: "P-M" }],
      images: [{ src: "https://cdn.shopify.com/p.jpg" }], options: [{ name: "Colour", values: ["Black"] }, { name: "Size", values: ["S", "M"] }],
    }], "https://shop.example", "GBP");
    expect(ps[0]).toMatchObject({ url: "https://shop.example/products/puffer", priceMinor: 12000, compareAtMinor: 15000, inStock: true, gender: "women", sizes: ["S", "M"], colours: ["black"] });
    expect(ps[0].categories).toContain("winterwear");
  });
  it("WooCommerce Store API", () => {
    const ps = normaliseWoo([{ id: 3, name: "Kids Rain Boots", permalink: "https://shop.example/p/boots", description: "", short_description: "Wellies", sku: "KB",
      prices: { price: "1800", regular_price: "2200", sale_price: "1800", currency_code: "GBP", currency_minor_unit: 2 }, images: [], categories: [{ name: "Kids", slug: "kids" }],
      tags: [], attributes: [{ name: "Size", terms: [{ name: "10" }, { name: "11" }] }], is_in_stock: true }]);
    expect(ps[0]).toMatchObject({ priceMinor: 1800, compareAtMinor: 2200, gender: "kids", sizes: ["10", "11"] });
    expect(ps[0].categories).toContain("shoes");
  });
});

describe("enrichment helpers", () => {
  it("prices", () => {
    expect(parsePrice("£1,299.50")).toEqual({ minor: 129950, currency: "GBP" });
    expect(parsePrice("19 USD")).toEqual({ minor: 1900, currency: "USD" });
    expect(parsePrice("free")).toBeNull();
  });
  it("only labels what the text says", () => {
    expect(enrich({ title: "Plain cotton tee" })).toMatchObject({ gender: null, colours: [] });
  });
});
