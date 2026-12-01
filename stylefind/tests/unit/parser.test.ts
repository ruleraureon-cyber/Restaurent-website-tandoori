import { describe, expect, it } from "vitest";
import { parseQuery } from "@/lib/search/parser";

describe("query parser — the brief's example searches", () => {
  it("black trousers", () => {
    const p = parseQuery("Black trousers");
    expect(p.colours).toEqual(["black"]);
    expect(p.productTypes).toEqual(["trousers"]);
    expect(p.termGroups[0]).toContain("pants"); // UK/US synonym
  });
  it("men's oversized white T-shirts", () => {
    const p = parseQuery("Men's oversized white T-shirts");
    expect(p.gender).toBe("men");
    expect(p.styles).toEqual(["oversized"]);
    expect(p.colours).toEqual(["white"]);
    expect(p.productTypes).toEqual(["t-shirt"]);
    expect(p.termGroups.flat()).not.toContain("men's");
  });
  it("women's winter jackets", () => {
    const p = parseQuery("Women's winter jackets");
    expect(p.gender).toBe("women");
    expect(p.categories).toContain("winterwear");
    expect(p.productTypes).toEqual(["jacket"]);
  });
  it("Nike trainers size 9 (known brand)", () => {
    const p = parseQuery("Nike trainers size 9", { brands: ["Nike", "Adidas"] });
    expect(p.brands).toEqual(["Nike"]);
    expect(p.sizes).toEqual(["9"]);
    expect(p.termGroups[0]).toContain("sneakers");
  });
  it("black leather jackets under £100", () => {
    const p = parseQuery("Black leather jackets under £100");
    expect(p.priceMaxMinor).toBe(10000);
    expect(p.currencyHint).toBe("GBP");
    expect(p.materials).toEqual(["leather"]);
    expect(p.colours).toEqual(["black"]);
  });
  it("waterproof jackets available tomorrow", () => {
    const p = parseQuery("Waterproof jackets available tomorrow");
    expect(p.styles).toEqual(["waterproof"]);
    expect(p.delivery?.maxDays).toBe(1);
    expect(p.inStockOnly).toBe(false);
  });
  it("affordable clothing stores near me", () => {
    const p = parseQuery("Affordable clothing stores near me");
    expect(p.tier).toBe("budget");
    expect(p.nearMe).toBe(true);
    expect(p.merchantIntent).toBe(true);
    expect(p.termGroups).toEqual([]);
  });
  it("luxury fashion brands in New York", () => {
    const p = parseQuery("Luxury fashion brands in New York");
    expect(p.tier).toBe("luxury");
    expect(p.place?.label).toBe("New York");
    expect(p.place?.country).toBe("US");
    expect(p.merchantIntent).toBe(true);
  });
  it("children's clothes under £25", () => {
    const p = parseQuery("Children's clothes under £25");
    expect(p.gender).toBe("kids");
    expect(p.priceMaxMinor).toBe(2500);
    expect(p.termGroups).toEqual([]);
  });
});

describe("query parser — edge cases", () => {
  it("price ranges and dollars", () => {
    expect(parseQuery("dresses between $20 and $45")).toMatchObject({ priceMinMinor: 2000, priceMaxMinor: 4500, currencyHint: "USD" });
    expect(parseQuery("jeans £30-£60")).toMatchObject({ priceMinMinor: 3000, priceMaxMinor: 6000 });
  });
  it("does not treat 'women' as 'men'", () => {
    expect(parseQuery("womens boots").gender).toBe("women");
  });
  it("letter sizes and free text", () => {
    const p = parseQuery("linen shirt size L slim fit");
    expect(p.sizes).toEqual(["L"]);
    expect(p.materials).toEqual(["linen"]);
    expect(p.styles).toEqual(["slim"]);
    expect(p.productTypes).toEqual(["shirt"]);
  });
  it("keeps unknown words as required terms", () => {
    expect(parseQuery("harrington jacket").termGroups).toEqual(expect.arrayContaining([["harrington"]]));
  });
  it("collection and free delivery", () => {
    const p = parseQuery("hoodie click and collect");
    expect(p.delivery?.collection).toBe(true);
    expect(parseQuery("trainers free delivery").delivery?.free).toBe(true);
  });
  it("is safe on hostile input", () => {
    expect(() => parseQuery("'; DROP TABLE products; -- (((( $$$ [[[")).not.toThrow();
    expect(parseQuery("x".repeat(5000)).raw.length).toBe(5000);
  });
});
